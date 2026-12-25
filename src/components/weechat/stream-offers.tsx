import { STREAM_NAMES } from '@/lib/weechat/stream-pass';

type Locale = 'fr' | 'en';
export type StreamPassState = { ready: boolean; replayUntil: string | null; liveUntil: string | null; replayActive: boolean; liveActive: boolean };

const day = (iso: string, l: Locale) => new Date(iso).toLocaleDateString(l === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** One line per broadcast: active until a date, or not active. */
export const streamStatus = (pass: StreamPassState, l: Locale) => (['replay', 'live'] as const).map(k => {
  const until = k === 'replay' ? pass.replayUntil : pass.liveUntil, active = k === 'replay' ? pass.replayActive : pass.liveActive;
  return { key: k, name: STREAM_NAMES[k][l], active, text: active && until ? (l === 'fr' ? `active jusqu’au ${day(until, l)}` : `active until ${day(until, l)}`) : (l === 'fr' ? 'non active' : 'not active') };
});
