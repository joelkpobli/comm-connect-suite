// Live broadcasting rights (Windows app): two independent rights with an end date each.
// Days are only ever added by the server after a verified purchase.
import type { Plan } from './landing-copy';
export type StreamPassKind = 'replay' | 'live' | 'total';
/** Both broadcasts are offered for two months when the camera licence is activated. */
export const CAMERA_STREAM_DAYS = 60;
export const STREAM_NAMES = {
  replay: { fr: 'Rediffusion en direct', en: 'Live replay' },
  live: { fr: 'Direct caméra', en: 'Camera live' },
} as const;
/** One grant per account, whatever the invoice: buying a pack that includes the licence again adds nothing. */
export const cameraStreamGrant = (userId: string) =>
  ({ p_user_id: userId, p_kind: 'total' as const, p_days: CAMERA_STREAM_DAYS, p_reference: `camera-stream:${userId}` });

// --- Prepaid passes: one broadcast, or both (Duo), for 7 days, 30 days or one year. ---
export type StreamFormula = 'replay' | 'live' | 'duo';
export const streamFormulas: Record<StreamFormula, { kind: StreamPassKind; name: { fr: string; en: string }; short: { fr: string; en: string }; about: { fr: string; en: string } }> = {
  replay: { kind: 'replay', name: { fr: 'Pass Rediffusion', en: 'Replay Pass' }, short: { fr: 'Rediffusion', en: 'Replay' },
    about: { fr: 'Une vidéo déjà enregistrée passe en continu sur vos pages comme un direct, et recommence toute seule à la fin.', en: 'A recorded video plays non-stop on your pages as a live broadcast and restarts by itself at the end.' } },
  live: { kind: 'live', name: { fr: 'Pass Direct caméra', en: 'Camera Live Pass' }, short: { fr: 'Direct caméra', en: 'Camera live' },
    about: { fr: 'Ce qui se passe maintenant, filmé par votre caméra ou montré sur l’écran du PC, part en direct avec votre micro.', en: 'What is happening now, filmed by your camera or shown on your PC screen, goes live with your microphone.' } },
  duo: { kind: 'total', name: { fr: 'Pass Duo', en: 'Duo Pass' }, short: { fr: 'Les deux (Duo)', en: 'Both (Duo)' },
    about: { fr: 'Les deux diffusions réunies : la Rediffusion en direct et le Direct caméra, à prix réduit.', en: 'Both broadcasts together: Live replay and Camera live, at a lower price.' } },
};
const spans = [
  { days: 7, fr: '7 jours', en: '7 days', single: { XOF: 1900, EUR: '2,90', USD: 3.2 }, duo: { XOF: 2900, EUR: '4,40', USD: 4.9 } },
  { days: 30, fr: '30 jours', en: '30 days', single: { XOF: 3900, EUR: '5,95', USD: 6.5 }, duo: { XOF: 5900, EUR: '9,00', USD: 9.9 } },
  { days: 365, fr: '1 an', en: '1 year', single: { XOF: 29900, EUR: '45,60', USD: 49.9 }, duo: { XOF: 44900, EUR: '68,50', USD: 74.9 } },
] as const;
const networks = { fr: 'YouTube, Facebook, TikTok, Twitch et autres, plusieurs à la fois', en: 'YouTube, Facebook, TikTok, Twitch and more, several at once' };
const scope = (f: StreamFormula, l: 'fr' | 'en') => f === 'duo' ? `${STREAM_NAMES.replay[l]} + ${STREAM_NAMES.live[l]}` : STREAM_NAMES[f][l];

export const streamPacks = (Object.keys(streamFormulas) as StreamFormula[]).flatMap(formula => spans.map(s => {
  const price = formula === 'duo' ? s.duo : s.single;
  return { id: `stream-${formula}-${s.days}`, formula, kind: streamFormulas[formula].kind, days: s.days, amountXOF: price.XOF, amountUSD: price.USD, eur: price.EUR,
    name: { fr: `${streamFormulas[formula].name.fr} · ${s.fr}`, en: `${streamFormulas[formula].name.en} · ${s.en}` } };
}));

/** Cards for the offer selector, in the visitor's language. */
export const streamPlans = (formula: StreamFormula, locale: 'fr' | 'en'): Plan[] => streamPacks.filter(p => p.formula === formula).map(p => ({
  id: p.id, name: p.name[locale], validity: p.days, ...(p.id === 'stream-duo-30' ? { popular: true } : {}),
  price: { XOF: p.amountXOF.toLocaleString('fr-FR').replace(/\s/g, ' '), EUR: p.eur, USD: p.amountUSD.toFixed(2).replace('.', ',') },
  lines: {
    fr: [`${scope(formula, 'fr')} : diffusion illimitée pendant ${p.days} jours`, networks.fr, 'Formats paysage et portrait, 720p ou 1080p', 'Weechat Camera requise', 'Sans renouvellement automatique'],
    en: [`${scope(formula, 'en')}: unlimited broadcasting for ${p.days} days`, networks.en, 'Landscape and portrait, 720p or 1080p', 'Weechat Camera required', 'No automatic renewal'],
  },
}));
