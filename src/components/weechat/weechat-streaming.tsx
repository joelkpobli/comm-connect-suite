import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Camera, Download, ExternalLink, Film, Monitor, Repeat, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useDemo } from './provider';
import platforms from '@/lib/weechat/stream-platforms.json';
import avatars from '@/lib/weechat/library-avatars.json';
import outfits from '@/lib/weechat/library-outfits.json';
import { studioPlans } from '@/lib/weechat/studio-hours';
import { CAMERA_STREAM_DAYS } from '@/lib/weechat/stream-pass';
import { SWAP_POINTS_PER_SECOND } from '@/lib/weechat/usage-meter';

const SETUP = 'https://github.com/joelkpobli/comm-connect-suite/releases/latest/download/Weechat-Setup.exe';
type Tab = 'avatars' | 'backgrounds' | 'outfits' | 'effects';
const EFFECTS = { fr: ['Glace', 'Neige', 'Tempête de sable', 'Pluie'], en: ['Ice', 'Snow', 'Sandstorm', 'Rain'] };
const SHOWN_OUTFITS = ['o-boubou-blanc', 'o-maillot-orange', 'o-veste-cuir', 'o-robe-pagne'];

/** Picture of the Windows app's Weechat Streaming screen: same places, same names. */
function StudioPreview({ fr }: { fr: boolean }) {
  const [tab, setTab] = useState<Tab>('avatars');
  const tabs: [Tab, string][] = [['avatars', 'Avatars'], ['backgrounds', fr ? 'Décors' : 'Backgrounds'], ['outfits', fr ? 'Tenues' : 'Outfits'], ['effects', fr ? 'Effets' : 'Effects']];
  return <figure className="overflow-hidden rounded-xl border border-border bg-card">
    <div className="grid gap-3 p-3 md:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-3">
        <p className="flex items-center justify-center gap-2 rounded-md bg-secondary px-3 py-2 text-sm font-semibold"><Upload size={15} />{fr ? 'Ajouter une image de référence' : 'Add a reference picture'}</p>
        <div className="grid grid-cols-4 gap-1" role="group" aria-label={fr ? 'Scène' : 'Scene'}>{tabs.map(([k, label]) => <Button key={k} size="sm" variant={k === tab ? 'default' : 'ghost'} className="h-8 px-1 text-xs" aria-pressed={k === tab} onClick={() => setTab(k)}>{label}</Button>)}</div>
        {tab === 'avatars' && <div className="grid grid-cols-4 gap-2 md:grid-cols-2">{avatars.slice(0, 4).map(a => <img key={a.id} src={a.url} alt="" loading="lazy" width={160} height={160} className="aspect-square w-full rounded-md object-cover" />)}</div>}
        {tab === 'backgrounds' && <p className="rounded-md border border-border p-3 text-sm text-muted-foreground">{fr ? 'Gardez le décor de l’avatar, votre vraie pièce, ou un arrière-plan de la bibliothèque.' : 'Keep the avatar’s background, your real room, or a library background.'}</p>}
        {tab === 'outfits' && <>
          <p className="text-sm text-muted-foreground">{fr ? 'Pulls, maillots, tenues africaines, vestes et chic. Vous pouvez aussi importer les vôtres.' : 'Sweaters, jerseys, African outfits, jackets and formal wear. You can also import your own.'}</p>
          <div className="grid grid-cols-4 gap-2 md:grid-cols-2">{outfits.filter(o => SHOWN_OUTFITS.includes(o.id)).map(o => <img key={o.id} src={o.url} alt={fr ? o.name : ''} loading="lazy" width={160} height={160} className="aspect-square w-full rounded-md object-cover" />)}</div>
        </>}
        {tab === 'effects' && <>
          <p className="text-sm font-semibold text-primary">{fr ? 'Bientôt disponible' : 'Coming soon'}</p>
          <ul className="grid grid-cols-2 gap-2">{EFFECTS[fr ? 'fr' : 'en'].map(n => <li key={n} className="rounded-md border border-dashed border-border px-2 py-4 text-center text-xs text-muted-foreground">{n}</li>)}</ul>
        </>}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold"><span className="rounded-md bg-secondary px-3 py-2">{fr ? 'Plateformes ▾' : 'Platforms ▾'}</span><span className="rounded-md bg-primary px-3 py-2 text-primary-foreground">{fr ? 'Lancer le live' : 'Go live'}</span></div>
        <div className="flex aspect-video min-h-52 flex-col items-center justify-center gap-2 rounded-lg bg-background p-4 text-center">
          <p className="font-bold">{fr ? 'Choisissez une source' : 'Choose a source'}</p>
          <span className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground"><Camera size={15} />{fr ? 'Activer la caméra' : 'Turn on camera'}</span>
          <span className="inline-flex items-center gap-2 rounded-md bg-secondary px-3 py-1.5 text-sm"><Film size={15} />{fr ? 'Importer une vidéo' : 'Import a video'}</span>
          <span className="inline-flex items-center gap-2 rounded-md bg-secondary px-3 py-1.5 text-sm"><Monitor size={15} />{fr ? 'Partager l’écran du PC' : 'Share the PC screen'}</span>
        </div>
      </div>
    </div>
    <figcaption className="border-t border-border px-4 py-2 text-xs text-muted-foreground">{fr ? 'L’écran Weechat Streaming du logiciel Windows, représenté simplement.' : 'The Weechat Streaming screen of the Windows app, shown in a simplified way.'}</figcaption>
  </figure>;
}

function PlatformGuides({ fr }: { fr: boolean }) {
  const locale = fr ? 'fr' : 'en';
  return <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{platforms.map(p => {
    const name = p.id === 'custom' && !fr ? 'Another platform' : p.name;
    return <li key={p.id}><Dialog>
      <DialogTrigger asChild><Button variant="outline" className="h-auto w-full justify-between py-3"><span className="truncate">{name}</span><ArrowRight size={15} /></Button></DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{name}</DialogTitle><DialogDescription>{p.needs[locale]}</DialogDescription></DialogHeader>
        <ol className="space-y-2">{p.steps[locale].map((step, i) => <li key={step} className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3 rounded-lg border border-border p-3 text-sm"><span className="font-bold text-primary">{i + 1}</span><span>{step}</span></li>)}</ol>
        {p.server && <p className="break-all text-sm text-muted-foreground">{fr ? 'Adresse remplie par Weechat : ' : 'Address filled in by Weechat: '}<code>{p.server}</code></p>}
        {p.site && <Button asChild variant="outline"><a href={p.site} target="_blank" rel="noreferrer">{fr ? 'Ouvrir le site' : 'Open the site'}<ExternalLink /></a></Button>}
      </DialogContent>
    </Dialog></li>;
  })}</ul>;
}

export function WeechatStreaming() {
  const { locale } = useDemo(); const fr = locale === 'fr';
  return <div className="mx-auto max-w-5xl space-y-12 px-5 py-10">
    <header className="space-y-4">
      <h1 className="text-3xl font-bold sm:text-4xl">Weechat Streaming <em className="new-tag">{fr ? 'Nouveau' : 'New'}</em></h1>
      <p className="max-w-2xl text-muted-foreground">{fr ? 'Passez en direct sur vos pages TikTok, YouTube, Facebook et autres, depuis votre PC Windows : avec votre avatar, votre caméra, votre écran ou une vidéo enregistrée.' : 'Go live on your TikTok, YouTube, Facebook and other pages from your Windows PC: with your avatar, your camera, your screen or a recorded video.'}</p>
      <div className="flex flex-wrap gap-3"><Button asChild><a href={SETUP} target="_blank" rel="noreferrer"><Download />{fr ? 'Télécharger Weechat' : 'Download Weechat'}</a></Button><Button asChild variant="outline"><a href="#pass">{fr ? 'Voir le pass' : 'See the pass'}</a></Button></div>
    </header>

    <StudioPreview fr={fr} />

    <section className="space-y-4"><h2 className="text-2xl font-semibold">{fr ? 'Deux usages, à ne pas confondre' : 'Two different uses'}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <article className="space-y-2 rounded-xl border border-border bg-card p-5"><Monitor className="text-primary" /><h3 className="text-lg font-bold">Weechat Streaming : {fr ? 'vos lives' : 'your lives'}</h3><p className="text-muted-foreground">{fr ? 'Vos spectateurs vous regardent sur TikTok, YouTube, Facebook… Il faut l’adresse et la clé de diffusion de la plateforme.' : 'Your viewers watch you on TikTok, YouTube, Facebook… You need the platform’s stream address and key.'}</p></article>
        <article id="boucle" className="space-y-2 rounded-xl border border-border bg-card p-5"><Repeat className="text-primary" /><h3 className="text-lg font-bold">{fr ? 'Diffusion en boucle : vos appels' : 'Loop broadcast: your calls'}</h3><p className="text-muted-foreground">{fr ? 'Votre interlocuteur voit une vidéo à la place de votre webcam, dans WhatsApp, Telegram, Zoom ou Meet. Aucune clé à configurer : choisissez « Weechat Camera » dans l’appel.' : 'The other person sees a video instead of your webcam, in WhatsApp, Telegram, Zoom or Meet. No key to set up: pick “Weechat Camera” in the call.'}</p></article>
      </div>
    </section>

    <section className="space-y-4"><h2 className="text-2xl font-semibold">{fr ? 'Configurez votre plateforme, étape par étape' : 'Set up your platform, step by step'}</h2>
      <p className="text-muted-foreground">{fr ? 'Cliquez sur une plateforme. Les mêmes étapes sont dans le logiciel, sous « Plateformes » → « Configurer ».' : 'Click a platform. The same steps are in the app, under “Platforms” → “Configure”.'}</p>
      <PlatformGuides fr={fr} />
      <p className="text-sm text-muted-foreground">{fr ? 'L’accès au direct et la clé dépendent de votre compte sur chaque plateforme. Certaines, dont TikTok, peuvent couper un direct qui répète une vidéo.' : 'Live access and keys depend on your account on each platform. Some, including TikTok, may stop a live that repeats a video.'}</p>
    </section>

    <section id="pass" className="scroll-mt-20 space-y-4 rounded-xl border border-border bg-card p-6">
      <h2 className="text-xl font-semibold">{fr ? 'Pass Weechat Streaming : lives et diffusion en boucle' : 'Weechat Streaming pass: lives and loop broadcast'}</h2>
      <dl className="grid gap-3 sm:grid-cols-3">{studioPlans.map(p => <div key={p.id} className="rounded-lg border border-border p-4"><dt className="text-sm text-muted-foreground">{p.validity === 365 ? (fr ? '1 an' : '1 year') : `${p.validity} ${fr ? 'jours' : 'days'}`}</dt><dd className="text-2xl font-bold">{p.price.XOF} <span className="text-sm font-normal">FCFA</span></dd><dd className="text-sm text-muted-foreground">{p.price.EUR} € · {p.price.USD} $</dd></div>)}</dl>
      <p className="text-sm text-muted-foreground">{fr ? `Weechat Camera requise ; son activation offre ${CAMERA_STREAM_DAYS} jours de lives. Le pass ne consomme pas de points. Un live avec avatar consomme en plus ${SWAP_POINTS_PER_SECOND} points par seconde. Sans renouvellement automatique.` : `Weechat Camera required; activating it includes ${CAMERA_STREAM_DAYS} days of lives. The pass uses no points. A live with an avatar also uses ${SWAP_POINTS_PER_SECOND} points per second. No automatic renewal.`}</p>
      <Button asChild><Link to="/credits" hash="studio">{fr ? 'Prendre un pass' : 'Get a pass'}<ArrowRight /></Link></Button>
    </section>
  </div>;
}
