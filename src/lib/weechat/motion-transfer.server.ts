import { motionInputSchema, motionQuote, motionTargets, MOTION_VIDEO_BYTES, MOTION_IMAGE_BYTES, type MotionInput, type MotionJob } from './motion-transfer';
import { motionBox, motionMovieDuration } from './motion-media';
import { supabaseAdmin } from '@/integrations/supabase/client.server';

const gateway = 'https://connector-gateway.lovable.dev/udc_viggle/v1';
export function motionConfigured() { return Boolean(process.env['UDC_VIGGLE_API_KEY'] && process.env['LOVABLE_API_KEY']); }
export class MotionProviderError extends Error { constructor(public status: number) { super(`viggle_http_${status}`); } }
export async function viggleCall(path: string, init: RequestInit = {}) {
  if (!motionConfigured()) throw new Error('not_configured');
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${process.env['LOVABLE_API_KEY']}`);
  headers.set('X-Connection-Api-Key', process.env['UDC_VIGGLE_API_KEY']!);
  const r = await fetch(`${gateway}${path}`, { ...init, headers, signal: AbortSignal.timeout(20000) });
  if (!r.ok) { const body = await r.text(); let code = 'unknown'; try { code = String(JSON.parse(body)?.error?.code ?? 'unknown'); } catch {} console.error('Viggle request rejected', r.status, code); throw new MotionProviderError(r.status); }
  return r.json() as Promise<{ id?: string; status?: string; video_url?: string | null; alpha_url?: string | null; balance?: number; error?: { code?: string } }>;
}
export function assertOwnedMotion(input: MotionInput, userId: string) {
  const prefix = `${userId}/`;
  if (!input.videoPath.startsWith(`${prefix}${input.id}/`) || input.photos.some(p => !p.path.startsWith(`${prefix}${input.id}/`))) throw new Error('not_found');
  if (!/\/video\.(mp4|mov)$/.test(input.videoPath) || input.photos.some(p => !/\/photo-\d+\.(png|jpg|webp)$/.test(p.path))) throw new Error('invalid_media');
}
async function signed(path: string) {
  const r = await supabaseAdmin.storage.from('motion-transfer').createSignedUrl(path, 3600);
  if (r.error || !r.data) throw new Error('media_unavailable');
  return r.data.signedUrl;
}
// Read headers and at most one 1 MiB metadata box, skipping the video payload entirely.
export async function videoDuration(url: string) {
  const size = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
  const bytes = Number(size.headers.get('content-length'));
  if (!size.ok || !bytes || bytes > MOTION_VIDEO_BYTES) throw new Error('invalid_media');
  async function range(offset: number, length: number) {
    const r = await fetch(url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` }, signal: AbortSignal.timeout(10000) });
    if (r.status !== 206 || Number(r.headers.get('content-length')) !== length) { await r.body?.cancel(); throw new Error('invalid_media'); }
    return new Uint8Array(await r.arrayBuffer());
  }
  for (let offset = 0, count = 0; offset + 16 <= bytes && count < 24; count++) {
    const header = await range(offset, 16); const box = motionBox(header);
    if (offset + box.size > bytes) throw new Error('invalid_media');
    if (count === 0 && !['ftyp', 'wide', 'free', 'moov', 'mdat'].includes(box.type)) throw new Error('invalid_media');
    if (box.type === 'moov') {
      if (box.size > 1048576) throw new Error('invalid_media');
      return motionMovieDuration(await range(offset, box.size));
    }
    offset += box.size;
  }
  throw new Error('video_unreadable');
}
export async function buildMotionForm(input: MotionInput, videoUrl: string, imageUrls: string[]) {
  const form = new FormData();
  if (input.mode === 'animation') {
    form.set('motion_video_url', videoUrl); form.set('image_url', imageUrls[0]!);
    form.set('background_mode', input.background === 'green' ? 'solid' : input.background);
    if (input.background === 'green') form.set('bg_color', '0,255,0');
  } else {
    form.set('driving_video_url', videoUrl);
    form.set('character_image_urls', JSON.stringify(imageUrls));
    form.set('enhance_mode', input.mode === 'standard' ? 'lite' : input.mode === 'realistic' ? 'planner' : 'agent');
    if (input.photos.length > 1 || input.photos[0]?.target) form.set('prompt', motionTargets(input.photos));
    form.set('watermark', 'false');
  }
  return form;
}
async function ownedJob(id: string, userId: string) {
  const r = await supabaseAdmin.from('motion_transfer_jobs').select('*').eq('id', id).eq('user_id', userId).maybeSingle();
  if (r.error) throw new Error('jobs_unavailable'); return r.data;
}
const jobView = (j: MotionJob): MotionJob => ({ id: j.id, mode: j.mode, seconds: j.seconds, people: j.people, cost: j.cost, state: j.state, result_url: j.result_url, alpha_url: j.alpha_url ?? null, failure: j.failure, refunded: j.refunded, created_at: j.created_at });
export async function startMotion(userId: string, raw: MotionInput) {
  const input = motionInputSchema.parse(raw); assertOwnedMotion(input, userId);
  if (!motionConfigured()) return { ok: false as const, error: 'not_configured' };
  const usage = await import('./provider-usage.server');
  if (await usage.isModulePaused('ai_generation')) return { ok: false as const, error: 'maintenance' };
  const existing = await ownedJob(input.id, userId);
  if (existing) return { ok: true as const, job: jobView(existing as MotionJob) };
  let videoUrl: string, imageUrls: string[], quote: ReturnType<typeof motionQuote>;
  try {
    videoUrl = await signed(input.videoPath);
    quote = motionQuote(input.mode, await videoDuration(videoUrl), input.photos.length);
    imageUrls = [];
    for (const p of input.photos) {
      const url = await signed(p.path);
      const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
      if (!r.ok || !Number(r.headers.get('content-length')) || Number(r.headers.get('content-length')) > MOTION_IMAGE_BYTES) throw new Error('invalid_media');
      imageUrls.push(url);
    }
  } catch { return { ok: false as const, error: 'invalid_media' }; }
  if (input.expectedCost !== quote.cost) return { ok: false as const, error: 'price_changed', cost: quote.cost };
  try { const balance = await viggleCall('/credits'); if (!Number.isFinite(balance.balance) || Number(balance.balance) < quote.providerCredits) return { ok: false as const, error: 'provider_balance' }; }
  catch { return { ok: false as const, error: 'provider_unavailable' }; }
  const created = await supabaseAdmin.from('motion_transfer_jobs').insert({ id: input.id, user_id: userId, mode: input.mode, seconds: quote.seconds, people: quote.people, cost: quote.cost, input }).select('*').single();
  if (created.error) { const duplicate = await ownedJob(input.id, userId); if (duplicate) return { ok: true as const, job: jobView(duplicate as MotionJob) }; throw new Error('jobs_unavailable'); }
  const debit = await supabaseAdmin.rpc('motion_charge', { p_id: input.id, p_user_id: userId });
  if (debit.error) {
    await supabaseAdmin.from('motion_transfer_jobs').update({ state: 'failed', failure: /insufficient/i.test(debit.error.message) ? 'insufficient' : 'charge_failed' }).eq('id', input.id).in('state', ['created','submitting']);
    await supabaseAdmin.rpc('motion_refund', { p_id: input.id });
    return { ok: false as const, error: /insufficient/i.test(debit.error.message) ? 'insufficient' : 'charge_failed' };
  }
  if (debit.data !== true) return { ok: true as const, job: jobView((await ownedJob(input.id, userId)) as MotionJob) };
  try {
    const form = await buildMotionForm(input, videoUrl, imageUrls);
    const r = await viggleCall(input.mode === 'animation' ? '/renders' : '/videos', { method: 'POST', body: form, ...(input.mode === 'animation' ? { headers: { 'Idempotency-Key': input.id } } : {}) });
    if (!r.id || !/^(render_|anim_)[A-Za-z0-9-]+$/.test(r.id)) throw new Error('unknown_submission');
    const saved = await supabaseAdmin.from('motion_transfer_jobs').update({ provider_id: r.id, state: 'pending' }).eq('id', input.id);
    if (saved.error) throw new Error('save_failed');
  } catch (e) {
    // A timeout/5xx may already have started a paid render. Never resubmit or claim a refund without confirmation.
    const rejected = e instanceof MotionProviderError && [400,401,402,403,404,413,422,429].includes(e.status);
    await supabaseAdmin.from('motion_transfer_jobs').update({ state: rejected ? 'failed' : 'uncertain', failure: rejected ? 'provider_rejected' : 'submission_unknown' }).eq('id', input.id);
    if (rejected) await reconcileMotion(input.id, userId);
  }
  return { ok: true as const, job: jobView((await ownedJob(input.id, userId)) as MotionJob) };
}
export async function reconcileMotion(id: string, userId: string) {
  const j = await ownedJob(id, userId); if (!j) throw new Error('not_found');
  if ((j.state === 'pending' || j.state === 'completed') && j.provider_id && motionConfigured()) {
    try {
      const status = await viggleCall(`/videos/${encodeURIComponent(j.provider_id)}`);
      if (status.status === 'ready') await supabaseAdmin.from('motion_transfer_jobs').update({ state: 'completed', result_url: status.video_url && /^https:\/\//.test(status.video_url) ? status.video_url : null, alpha_url: status.alpha_url && /^https:\/\//.test(status.alpha_url) ? status.alpha_url : null }).eq('id', id).in('state', ['pending','completed']);
      else if (status.status === 'failed' || status.status === 'cancelled') await supabaseAdmin.from('motion_transfer_jobs').update({ state: 'failed', failure: status.error?.code === 'INSUFFICIENT_CREDITS' ? 'provider_balance' : 'provider_failed' }).eq('id', id).eq('state', 'pending');
      else await supabaseAdmin.from('motion_transfer_jobs').update({ state: j.state }).eq('id', id).eq('state', j.state);
    } catch { /* Transport failure is not a failed generation. Rotate the sweep batch without changing status. */
      await supabaseAdmin.from('motion_transfer_jobs').update({ state: j.state }).eq('id', id).eq('state', j.state);
    }
  } else if (j.state === 'submitting' && Date.now() - new Date(j.updated_at).getTime() > 120000) {
    await supabaseAdmin.from('motion_transfer_jobs').update({ state: 'uncertain', failure: 'submission_unknown' }).eq('id', id).eq('state', 'submitting');
  }
  const now = await ownedJob(id, userId);
  if (now?.state === 'failed' && !now.refunded) await supabaseAdmin.rpc('motion_refund', { p_id: id });
  if (now && ['failed','completed'].includes(now.state)) {
    const input = motionInputSchema.safeParse(now.input);
    if (input.success) { assertOwnedMotion(input.data, userId); await supabaseAdmin.storage.from('motion-transfer').remove([input.data.videoPath, ...input.data.photos.map(p => p.path)]); }
  }
  return jobView((await ownedJob(id, userId)) as MotionJob);
}
export async function listMotion(userId: string) {
  const r = await supabaseAdmin.from('motion_transfer_jobs').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(10);
  if (r.error) throw new Error('jobs_unavailable');
  return Promise.all((r.data ?? []).map(j => jobView(j as MotionJob)));
}
export async function sweepMotion() {
  const r = await supabaseAdmin.from('motion_transfer_jobs').select('id,user_id').or('state.eq.pending,state.eq.submitting,and(state.eq.failed,refunded.eq.false)').order('updated_at').limit(4);
  if (r.error) throw new Error('jobs_unavailable');
  // One bounded batch; no queue or shared promises across requests.
  await Promise.all((r.data ?? []).map(j => reconcileMotion(j.id, j.user_id))); 
  return { checked: r.data?.length ?? 0 };
}
