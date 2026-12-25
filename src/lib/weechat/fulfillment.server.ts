// Shared purchase fulfillment (server only): every provider verifies the payment first,
// then credits through here with a unique provider reference so writes stay idempotent.
import type { CatalogueItem } from './catalog';
import { CAMERA_STUDIO_BONUS_SECONDS, studioClient, studioReady } from './studio-hours';
import { CAMERA_STREAM_DAYS, cameraStreamGrant } from './stream-pass';
import { giveCameraSwapGift } from './gifts.server';
import { CAMERA_SWAP_GIFT_MINUTES } from './gifts';

/** Credits a verified purchase; the unique reference makes every write idempotent. */
export async function grantItem(item: CatalogueItem, userId: string, ref: string, provider: string, paidXOF: number = item.amountXOF) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  // Affiliate commission first, while this is still the buyer's first pack; it never blocks the credit.
  try { const { recordCommission } = await import('./affiliate.server'); await recordCommission(supabaseAdmin, item, userId, ref, paidXOF); }
  catch (e) { console.error('commission skipped', e instanceof Error ? e.message : e); }
  const reason = `Achat ${item.label} (${provider})`;
  const ready = await studioReady(supabaseAdmin);
  if (item.id.startsWith('studio-') && !ready) throw new Error('Studio fulfillment unavailable');
  if (ready && (item.studioSeconds ?? 0) > 0) {
    const r = await studioClient(supabaseAdmin).rpc('post_studio_operation', { p_user_id: userId, p_seconds: item.studioSeconds, p_reference: `studio:${ref}`, p_reason: reason, p_days: item.validityDays });
    if (r.error) throw new Error('Studio fulfillment failed');
  }
  if (item.streamKind && (item.streamDays ?? 0) > 0) {
    // The purchase reference makes a repeated delivery of the same payment add no extra days.
    const r = await supabaseAdmin.rpc('grant_stream_pass', { p_user_id: userId, p_kind: item.streamKind, p_days: item.streamDays ?? 0, p_reference: `stream:${ref}` });
    if (r.error) { console.error('stream pass failed', r.error.message); throw new Error('Stream fulfillment failed'); }
  }
  if (item.points > 0) {
    const { error } = await supabaseAdmin.rpc('post_credit_operation', { p_user_id: userId, p_amount: item.points, p_kind: 'purchase', p_reason: reason, p_reference: ref });
    if (error) { console.error('credit failed', error.message); throw new Error('Fulfillment failed'); }
  }
  if (item.audioSeconds > 0) {
    const { error } = await supabaseAdmin.rpc('post_audio_operation', { p_user_id: userId, p_seconds: item.audioSeconds, p_kind: 'purchase', p_reason: reason, p_reference: ref });
    if (error) { console.error('audio failed', error.message); throw new Error('Fulfillment failed'); }
  }
  if (item.validityDays > 0) {
    const targets = [item.points > 0 && 'credits', item.audioSeconds > 0 && 'audio'].filter(Boolean) as string[];
    for (const t of targets) {
      const { error } = await supabaseAdmin.rpc('apply_purchase_validity', { p_user_id: userId, p_target: t, p_days: item.validityDays, p_reference: ref });
      if (error) { console.error('validity failed', t, error.message); throw new Error('Validity fulfillment failed'); }
    }
  }
  if (item.cameraLicense) {
    const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (error || !data.user) throw new Error('Fulfillment failed');
    if (ready) {
      const r = await studioClient(supabaseAdmin).rpc('post_studio_operation', { p_user_id: userId, p_seconds: CAMERA_STUDIO_BONUS_SECONDS, p_reference: `camera-welcome:${userId}`, p_reason: 'Bonus caméra : 72 heures', p_days: 365 });
      if (r.error) throw new Error('Studio welcome fulfillment failed');
    }
    // Two months of live broadcasting start with the licence; the owner-scoped reference keeps a retry or a second pack from adding more.
    const pass = await supabaseAdmin.rpc('grant_stream_pass', cameraStreamGrant(userId));
    if (pass.error) { console.error('stream pass failed', pass.error.message); throw new Error('Stream welcome fulfillment failed'); }
    await giveCameraSwapGift(supabaseAdmin, userId);
    if (!data.user.app_metadata?.['camera_license']) {
      const r = await supabaseAdmin.auth.admin.updateUserById(userId, { app_metadata: { ...data.user.app_metadata, camera_license: true, camera_license_ref: ref } });
      if (r.error) throw new Error('Fulfillment failed');
    }
  }
  await sendReceipt(item, userId, ref, provider);
}

/** Best-effort receipt: a mail failure never undoes or blocks a verified credit. */
async function sendReceipt(item: CatalogueItem, userId: string, ref: string, provider: string) {
  try {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
    const email = data.user?.email;
    if (!email) return;
    const lines: string[] = [];
    if (item.streamKind) lines.push(`Pass Studio Caméra : vidéo en boucle, rediffusion et direct pendant ${item.streamDays} jours`);
    else if ((item.studioSeconds ?? 0) > 0) lines.push(`${(item.studioSeconds ?? 0) / 3600} heures de vidéo en boucle`);
    if (item.points > 0) lines.push(`${item.points.toLocaleString('fr-FR')} points`);
    if (item.audioSeconds > 0) lines.push(`${Math.round(item.audioSeconds / 60)} minutes de traduction`);
    if (item.cameraLicense) lines.push('Licence Weechat Camera à vie');
    if (item.cameraLicense) lines.push(`${CAMERA_STREAM_DAYS} jours de diffusion en direct offerts`);
    if (item.cameraLicense) lines.push(`${CAMERA_SWAP_GIFT_MINUTES} minutes de Swap Live offertes (une fois)`);
    const { sendTemplateEmail } = await import('@/lib/email-templates/send-email');
    await sendTemplateEmail('payment-receipt', email, { templateData: { packLabel: item.label, provider, lines, reference: ref }, idempotencyKey: `payment-receipt-${ref}` });
  } catch (e) { console.error('receipt email failed', e instanceof Error ? e.message : e); }
}
