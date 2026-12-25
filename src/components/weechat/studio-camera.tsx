import { Link } from '@tanstack/react-router';
import { ArrowRight, Download, Film, Monitor, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemo } from './provider';
import { studioPlans } from '@/lib/weechat/studio-hours';
import { STUDIO_FEATURES, studioFeatureCopy, type StudioFeature } from '@/lib/weechat/studio-camera';
import { CAMERA_STREAM_DAYS } from '@/lib/weechat/stream-pass';

const icons = { boucle: Repeat, rediffusion: Film, direct: Monitor };
const SETUP = 'https://github.com/joelkpobli/comm-connect-suite/releases/latest/download/Weechat-Setup.exe';

function PassPrices({ fr }: { fr: boolean }) {
  return <section className="space-y-4 rounded-xl border border-border bg-card p-6">
    <h2 className="text-xl font-semibold">{fr ? 'Pass Studio Caméra : les trois fonctions réunies' : 'Camera Studio pass: all three features'}</h2>
    <dl className="grid gap-3 sm:grid-cols-3">{studioPlans.map(p => <div key={p.id} className="rounded-lg border border-border p-4"><dt className="text-sm text-muted-foreground">{p.validity === 365 ? (fr ? '1 an' : '1 year') : `${p.validity} ${fr ? 'jours' : 'days'}`}</dt><dd className="text-2xl font-bold">{p.price.XOF} <span className="text-sm font-normal">FCFA</span></dd><dd className="text-sm text-muted-foreground">{p.price.EUR} € · {p.price.USD} $</dd></div>)}</dl>
    <p className="text-sm text-muted-foreground">{fr ? `Weechat Camera requise. Son activation offre ${CAMERA_STREAM_DAYS} jours de direct. Sans renouvellement automatique.` : `Weechat Camera required. Activating it includes ${CAMERA_STREAM_DAYS} days of live broadcasting. No automatic renewal.`}</p>
    <div className="flex flex-wrap gap-3"><Button asChild><Link to="/credits" hash="studio">{fr ? 'Prendre un pass' : 'Get a pass'}<ArrowRight /></Link></Button><Button asChild variant="outline"><a href={SETUP} target="_blank" rel="noreferrer"><Download />{fr ? 'Télécharger Weechat' : 'Download Weechat'}</a></Button></div>
  </section>;
}

export function StudioCameraHub() {
  const { locale } = useDemo(); const fr = locale === 'fr'; const c = studioFeatureCopy[locale];
  return <div className="mx-auto max-w-4xl space-y-8 px-5 py-10">
    <header><h1 className="text-3xl font-bold">{fr ? 'Studio Caméra' : 'Camera Studio'}</h1><p className="mt-3 text-muted-foreground">{fr ? 'Trois façons de diffuser depuis votre PC Windows. Aucune ne consomme de points.' : 'Three ways to broadcast from your Windows PC. None of them uses points.'}</p></header>
    <ul className="grid gap-4 md:grid-cols-3">{STUDIO_FEATURES.map(id => { const Icon = icons[id]; return <li key={id}><Link to="/studio-camera/$fonction" params={{ fonction: id }} className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5 text-foreground hover:border-primary"><Icon className="text-primary" /><strong className="text-lg">{c[id].name}</strong><span className="text-sm text-muted-foreground">{c[id].line}</span><span className="mt-auto inline-flex items-center gap-1 text-sm text-primary">{fr ? 'Ouvrir' : 'Open'}<ArrowRight size={15} /></span></Link></li>; })}</ul>
    <PassPrices fr={fr} />
  </div>;
}

export function StudioCameraFeature({ id }: { id: StudioFeature }) {
  const { locale } = useDemo(); const fr = locale === 'fr'; const c = studioFeatureCopy[locale][id]; const Icon = icons[id];
  return <div className="mx-auto max-w-4xl space-y-8 px-5 py-10">
    <nav className="flex flex-wrap gap-2" aria-label={fr ? 'Fonctions du Studio Caméra' : 'Camera Studio features'}>{STUDIO_FEATURES.map(f => <Button key={f} asChild size="sm" variant={f === id ? 'default' : 'outline'}><Link to="/studio-camera/$fonction" params={{ fonction: f }}>{studioFeatureCopy[locale][f].name}</Link></Button>)}</nav>
    <header><Icon className="text-primary" size={30} /><h1 className="mt-3 text-3xl font-bold">{c.name}</h1><p className="mt-3 text-muted-foreground">{c.about}</p></header>
    <ol className="space-y-3">{c.steps.map((s, i) => <li key={s} className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3 rounded-lg border border-border bg-card p-4"><span className="font-bold text-primary">{i + 1}</span><span>{s}</span></li>)}</ol>
    <p className="rounded-lg border border-border bg-secondary p-4 text-sm">{c.note}</p>
    <PassPrices fr={fr} />
  </div>;
}
