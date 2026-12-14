import { Button } from '@/components/ui/button';
import { STREAM_NAMES, streamFormulas, type StreamFormula } from '@/lib/weechat/stream-pass';

type Locale = 'fr' | 'en';
export type StreamPassState = { ready: boolean; replayUntil: string | null; liveUntil: string | null; replayActive: boolean; liveActive: boolean };

const day = (iso: string, l: Locale) => new Date(iso).toLocaleDateString(l === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** One line per broadcast: active until a date, or not active. */
export const streamStatus = (pass: StreamPassState, l: Locale) => (['replay', 'live'] as const).map(k => {
  const until = k === 'replay' ? pass.replayUntil : pass.liveUntil, active = k === 'replay' ? pass.replayActive : pass.liveActive;
  return { key: k, name: STREAM_NAMES[k][l], active, text: active && until ? (l === 'fr' ? `active jusqu’au ${day(until, l)}` : `active until ${day(until, l)}`) : (l === 'fr' ? 'non active' : 'not active') };
});

/** Choice between one broadcast or both, with one sentence saying what the chosen one does. */
export function StreamFormulaPicker({ value, onChange, locale, pass }: { value: StreamFormula; onChange: (f: StreamFormula) => void; locale: Locale; pass?: StreamPassState | undefined }) {
  const fr = locale === 'fr';
  return <div className="stream-formulas">
    <div className="offer-currencies" role="group" aria-label={fr ? 'Formule de diffusion' : 'Broadcasting plan'}>
      {(['duo', 'replay', 'live'] as const).map(f => <Button size="sm" variant="ghost" key={f} aria-pressed={value === f} onClick={() => onChange(f)}>{streamFormulas[f].short[locale]}</Button>)}
    </div>
    <p>{streamFormulas[value].about[locale]}</p>
    <p>{fr ? 'Vos spectateurs voient la mention « en direct » de la plateforme. 2 mois des deux diffusions sont offerts à l’activation de Weechat Camera.' : 'Your viewers see the platform’s “live” label. 2 months of both broadcasts are offered when Weechat Camera is activated.'}</p>
    {pass?.ready && <p className="stream-state">{streamStatus(pass, locale).map(s => <span key={s.key} data-active={s.active}>{s.name} : {s.text}</span>)}</p>}
  </div>;
}
