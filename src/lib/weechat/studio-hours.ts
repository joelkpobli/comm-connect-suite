import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { Plan } from './landing-copy';
export const CAMERA_STUDIO_BONUS_SECONDS = 72 * 3600;
export const studioBonusHours: Record<string, number> = { decouverte: 6, starter: 24, standard: 72, premium: 168, ultimate: 720 };
/** « Pass Weechat Streaming » : lives on social pages and the loop broadcast in calls, for one period. */
export const studioPacks = [
  { id: 'studio-week', name: { fr: '7 jours', en: '7 days' }, hours: 168, days: 7, amountXOF: 1500, amountUSD: 2.5, eur: '2,30' },
  { id: 'studio-month', name: { fr: '30 jours', en: '30 days' }, hours: 720, days: 30, amountXOF: 3900, amountUSD: 6.5, eur: '5,95' },
  { id: 'studio-year', name: { fr: '1 an', en: '1 year' }, hours: 8760, days: 365, amountXOF: 24900, amountUSD: 41.5, eur: '38' },
] as const;
// Extend only the generated client's RPC surface; never create another Supabase client.
type StudioRpc = { rpc(name: 'get_studio_account' | 'studio_hours_ready' | 'post_studio_operation', args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };
export const studioClient = (client: SupabaseClient<Database>) => client as unknown as StudioRpc;
export async function studioReady(client: SupabaseClient<Database>) {
  const result = await studioClient(client).rpc('studio_hours_ready');
  return !result.error && result.data === true;
}
export function studioAccount(data: unknown) {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') return { seconds: 0, expiresAt: null };
  const r = row as Record<string, unknown>;
  return { seconds: Math.max(0, Number(r['seconds']) || 0), expiresAt: typeof r['expires_at'] === 'string' ? r['expires_at'] : null };
}
export function withStudioBonuses(plans: Plan[], enabled: boolean): Plan[] {
  if (!enabled) return plans;
  return plans.map(p => {
    const hours = studioBonusHours[p.id];
    if (!hours) return p;
    return { ...p, lines: {
      fr: [...p.lines.fr, `Bonus : ${hours} h de vidéo en boucle`],
      en: [...p.lines.en, `Bonus: ${hours} h of looping video`],
    } };
  });
}
export const studioPlans: Plan[] = studioPacks.map(p => ({
  id: p.id, name: `Pass Weechat Streaming · ${p.name.fr}`, ...(p.id === 'studio-month' ? { popular: true } : {}),
  price: { XOF: p.amountXOF.toLocaleString('fr-FR').replace(/\s/g, ' '), EUR: p.eur, USD: String(p.amountUSD).replace('.', ',') },
  validity: p.days,
  lines: {
    fr: ['Lives : caméra, écran ou vidéo enregistrée', 'Diffusion en boucle dans vos appels', 'Guides pas à pas par plateforme', 'Sans points (avatar en direct en plus) · Weechat Camera requise', `Valable ${p.days} jours, sans renouvellement automatique`],
    en: ['Lives: camera, screen or recorded video', 'Loop broadcast in your calls', 'Step-by-step platform guides', 'No points (live avatar extra) · Weechat Camera required', `Valid ${p.days} days, no automatic renewal`],
  },
}));
