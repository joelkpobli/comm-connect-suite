import { mp3Seconds } from './mp3';
import { mp4DurationSeconds } from './mp4-duration';
import { billedSeconds, estimateSpeechSeconds, type TalkingPhotoRequest } from './talking-photo';
import { base64ToBytes, bytesToBase64, wavSeconds } from './voice-message';
import { aiTaskCost, aiTaskReference, CHARACTER_SWAP_MAX_BYTES, CHARACTER_SWAP_MAX_SECONDS, TALKING_PHOTO_MAX_SECONDS, type AiTaskKind, type CharacterSwapScenery } from './ai-pricing';
import type { AiTaskResult } from './ai-tasks.functions';

// Job tickets bind a provider job id to its owner so one user cannot poll another user's results.
async function sign(kind: string, userId: string, jobId: string) {
  const secret = process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!secret) throw new Error('missing_signing_secret');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`ai-job|${kind}|${userId}|${jobId}`));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, '0')).join('');
}
async function makeJobTicket(kind: string, userId: string, jobId: string) { return `${jobId}.${await sign(kind, userId, jobId)}`; }
export async function readJobTicket(kind: string, userId: string, ticket: string) {
  const i = ticket.lastIndexOf('.');
  if (i <= 0) return null;
  const jobId = ticket.slice(0, i), sig = ticket.slice(i + 1);
  return sig === await sign(kind, userId, jobId) ? jobId : null;
}

// One wording for the charge and its refund: the ledger refuses a reference replayed with another reason.
async function postOperation(kind: AiTaskKind, userId: string, taskId: string, amount: number, refund = false) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const label = kind === 'talking_photo' ? 'Photo parlante' : 'Transformation totale';
  return supabaseAdmin.rpc('post_credit_operation', { p_user_id: userId, p_amount: amount, p_kind: refund ? 'refund' : 'usage', p_reason: refund ? `Remboursement — ${label}` : label, p_reference: aiTaskReference(kind, userId, taskId, refund) });
}

export async function run(kind: AiTaskKind, userId: string, units: number, submit: (a: import('./ai-adapters.server').AsyncAiAdapter) => Promise<{ providerJobId: string }>): Promise<AiTaskResult> {
  const { getAdapter, AdapterUnavailable } = await import('./ai-adapters.server');
  const usage = await import('./provider-usage.server');
  if (await usage.isModulePaused('ai_generation')) return { ok: false, error: 'maintenance' };
  let adapter;
  try { adapter = getAdapter(kind); } catch (e) { if (e instanceof AdapterUnavailable) return { ok: false, error: 'provider_not_configured' }; throw e; }
  const cost = aiTaskCost(kind, units);
  const taskId = crypto.randomUUID();
  const debit = await postOperation(kind, userId, taskId, -cost);
  if (debit.error) return { ok: false, error: /insufficient/i.test(debit.error.message) ? 'insufficient' : 'failed' };
  try {
    const job = await submit(adapter);
    await usage.recordProviderEvent(adapter.name, kind, 'ok', 'ai_generation');
    return { ok: true, taskId, providerJobId: await makeJobTicket(kind, userId, `${job.providerJobId}~${taskId}~${cost}`), cost };
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : String(e);
    const billing = e instanceof Error && e.message === 'provider_billing';
    const rejected = /audit|illegal|moderation/i.test(errMsg);
    console.error(`ai task ${kind} submit failed`, errMsg);
    await usage.recordProviderEvent(adapter.name, kind, billing ? 'billing' : 'failed', 'ai_generation', errMsg);
    await postOperation(kind, userId, taskId, cost, true);
    return { ok: false, error: billing ? 'provider_billing' : rejected ? 'content_rejected' : 'provider_failed' };
  }
}


export type TalkingPhotoResult = AiTaskResult | { ok: false; error: 'too_long' | 'audio_invalid' };
export type TalkingPhotoDeps = { balance: () => Promise<number>; voiceKey: string | undefined; speak?: typeof import('./voice-message.server').palabraSpeak };

/** The video lasts as long as the voice, so the price is measured here from the voice itself. */
export async function startTalkingPhoto(userId: string, input: TalkingPhotoRequest, deps: TalkingPhotoDeps): Promise<TalkingPhotoResult> {
  let audio: string, voiceSeconds: number, billed: number;
  if (input.mode === 'audio') {
    const seconds = wavSeconds(base64ToBytes(input.audio));
    if (seconds === null || seconds <= 0) return { ok: false, error: 'audio_invalid' };
    if (seconds > TALKING_PHOTO_MAX_SECONDS + 0.4) return { ok: false, error: 'too_long' };
    audio = `data:audio/wav;base64,${input.audio}`; voiceSeconds = seconds; billed = billedSeconds(seconds);
  } else {
    if (!deps.voiceKey) return { ok: false, error: 'provider_not_configured' };
    const most = estimateSpeechSeconds(input.script);
    // Checked before the voice is made, so an empty account cannot spend the voice provider's credit.
    if (await deps.balance() < aiTaskCost('talking_photo', most)) return { ok: false, error: 'insufficient' };
    const speak = deps.speak ?? (await import('./voice-message.server')).palabraSpeak;
    let mp3: Uint8Array;
    try { mp3 = await speak(deps.voiceKey, input.script, input.language, input.voice === 'female' ? 'default_high' : 'default_low'); }
    catch (e) { console.error('talking photo voice', e instanceof Error ? e.message : e); return { ok: false, error: 'provider_failed' }; }
    voiceSeconds = mp3Seconds(mp3);
    if (voiceSeconds <= 0) return { ok: false, error: 'provider_failed' };
    if (voiceSeconds > TALKING_PHOTO_MAX_SECONDS + 0.4) return { ok: false, error: 'too_long' };
    audio = `data:audio/mpeg;base64,${bytesToBase64(mp3)}`; billed = Math.min(most, billedSeconds(voiceSeconds));
  }
  return run('talking_photo', userId, billed, (a) => a.submitTalkingPhoto({ image: input.image, audio, seconds: Math.ceil(voiceSeconds) }));
}

export type CharacterSwapResult = AiTaskResult | { ok: false; error: 'video_too_long' | 'video_unreadable' };

// Shared by the website and the Windows app: duration is measured here, never trusted from the caller.
export async function startCharacterSwap(userId: string, raw: Uint8Array, characterImage: string, scenery: CharacterSwapScenery = 'video'): Promise<CharacterSwapResult> {
  if (raw.byteLength > CHARACTER_SWAP_MAX_BYTES) return { ok: false, error: 'video_too_long' };
  const dur = mp4DurationSeconds(raw);
  if (!dur || dur <= 0) return { ok: false, error: 'video_unreadable' };
  const seconds = Math.ceil(dur);
  if (seconds > CHARACTER_SWAP_MAX_SECONDS) return { ok: false, error: 'video_too_long' };
  return run('character_swap', userId, seconds, (a) => a.submitCharacterSwap({ video: raw, characterImage, seconds, scenery }));
}

/** Status of one of the caller's jobs. A job the provider could not finish gives its points back, once. */
export async function taskStatus(userId: string, kind: AiTaskKind, ticket: string) {
  const payload = await readJobTicket(kind, userId, ticket);
  if (!payload) return { state: 'failed' as const, error: 'not_found' };
  const [jobId = '', taskId, cost] = payload.split('~');
  const { getAdapter, jobProvider, AdapterUnavailable } = await import('./ai-adapters.server');
  let adapter;
  try { adapter = getAdapter(kind, jobProvider(jobId)); }
  catch (e) { if (e instanceof AdapterUnavailable) return { state: 'failed' as const, error: 'provider_not_configured' }; throw e; }
  const status = await adapter.status(jobId);
  if (status.state !== 'failed') return status;
  // Tickets issued before this rule carry no charge to give back.
  if (!taskId || !(Number(cost) > 0)) return { ...status, refunded: false };
  const refund = await postOperation(kind, userId, taskId, Number(cost), true);
  if (refund.error) console.error('ai task refund failed', refund.error.message);
  const usage = await import('./provider-usage.server');
  await usage.recordProviderEvent(adapter.name, kind, 'failed', 'ai_generation', status.reason);
  return { ...status, refunded: !refund.error };
}
