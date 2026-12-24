import { useState } from 'react';
import { Play, Monitor, ArrowRight } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { TELEGRAM_CHANNEL_URL, WHATSAPP_CHANNEL_URL, whatsappLink } from '@/lib/weechat/contact';
import guidePoster from '@/assets/demos/weechat-guide.jpg.asset.json';
import guide from '@/assets/demos/weechat-guide-clean.mp4.asset.json';

export function CameraDemos({ fr, compact = false }: { fr: boolean; compact?: boolean }) {
  if (compact) return <section className="grid min-w-0 gap-4 rounded-xl border border-primary/30 bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
    <div className="min-w-0"><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">{fr ? 'Avant votre premier achat' : 'Before your first purchase'}</p><h2 className="text-xl font-semibold">{fr ? 'Voyez Weechat en action' : 'See Weechat in action'}</h2><p className="mt-2 text-sm text-muted-foreground">{fr ? 'Des images réelles du logiciel. Regardez le résultat et les étapes avant d’activer votre caméra.' : 'Real footage of the software. Watch the result and steps before activating your camera.'}</p></div>
    <Dialog><DialogTrigger asChild><Button className="h-auto whitespace-normal py-3"><Play size={18} />{fr ? 'Voir les démonstrations' : 'Watch demonstrations'}</Button></DialogTrigger><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-xl p-4 sm:p-6"><DialogTitle>{fr ? 'Weechat en action' : 'Weechat in action'}</DialogTitle><DialogDescription>{fr ? 'Démonstrations réelles à regarder avant votre achat.' : 'Real demonstrations to watch before buying.'}</DialogDescription><CameraDemos fr={fr} /><Button asChild className="h-auto whitespace-normal py-3"><Link to="/credits" hash="camera">{fr ? 'Voir les avantages de Weechat Camera' : 'See Weechat Camera benefits'}<ArrowRight size={16} /></Link></Button></DialogContent></Dialog>
  </section>;
  return <DemoPlayer fr={fr} />;
}

function DemoPlayer({ fr }: { fr: boolean }) {
  const [failed, setFailed] = useState(false);
  return <section aria-label={fr ? 'Démonstrations Weechat' : 'Weechat demonstrations'} className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
    <div><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">{fr ? 'Regardez avant de payer' : 'Watch before paying'}</p><h2 className="text-xl font-semibold sm:text-2xl">{fr ? 'Voyez le résultat, pas seulement une promesse' : 'See the result, not just a promise'}</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{fr ? 'Vraies captures du logiciel, avec la voix du présentateur. Montage resserré : les attentes sont coupées, le résultat n’est pas modifié.' : 'Real software recordings with the presenter’s original voice. Edited for clarity: waiting is cut, the result is unchanged.'}</p></div>
    <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{fr ? 'Découvrez Swap Live dans le logiciel' : 'Discover Swap Live inside the software'}</h3><span className="text-sm text-muted-foreground">1 min 20</span></div>
      <p className="text-sm leading-relaxed text-muted-foreground">{fr ? 'Avant d’activer votre caméra, regardez comment choisir votre avatar, préparer son décor et le voir suivre vos mouvements. Cette vidéo montre le logiciel, pas encore un appel WhatsApp.' : 'Before activating your camera, watch how to choose your avatar, prepare its setting and see it follow your movements. This video shows the software, not a WhatsApp call yet.'}</p>
      <ol className="grid gap-2 text-sm sm:grid-cols-3">
        {[fr ? 'Choisir un avatar' : 'Choose an avatar', fr ? 'Préparer le décor' : 'Prepare the setting', fr ? 'Voir le résultat en direct' : 'See the live result'].map((step, index) => <li key={step} className="flex items-center gap-2"><span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{index + 1}</span>{step}</li>)}
      </ol>
      <p className="text-xs text-muted-foreground">{fr ? 'Lancez la vidéo quand vous êtes prêt · Son avec la voix originale du présentateur.' : 'Play when you are ready · Audio features the presenter’s original voice.'}</p>
    </div>
    <video controls playsInline preload="none" poster={guidePoster.url} src={guide.url} aria-label={fr ? 'Choisir un avatar et découvrir Swap Live' : 'Choose an avatar and discover Swap Live'} onError={() => setFailed(true)} className="aspect-video w-full rounded-lg bg-background object-contain" />
    {failed && <p role="alert" className="text-sm text-destructive">{fr ? 'La vidéo ne peut pas être lue ici. Retrouvez les démonstrations sur nos chaînes ci-dessous.' : 'This video cannot play here. Watch the demonstrations on our channels below.'}</p>}
    <div className="flex items-start gap-2 text-sm text-muted-foreground"><Monitor size={18} className="mt-0.5 shrink-0" /><p>{fr ? 'Vidéos accessibles sur téléphone ; utilisation de Weechat Camera sur PC Windows 10/11 uniquement. Utilisez le plein écran pour lire les réglages du logiciel.' : 'Watch on your phone; Weechat Camera itself requires a Windows 10/11 PC. Use fullscreen to read the software settings.'}</p></div>
    <div className="border-t border-border pt-4"><p className="mb-3 text-sm font-medium">{fr ? 'Voir plus de démonstrations et suivre les nouveautés' : 'More demonstrations and updates'}</p><div className="grid gap-2 sm:grid-cols-2"><Button asChild variant="outline" className="h-auto whitespace-normal py-3"><a href={WHATSAPP_CHANNEL_URL} target="_blank" rel="noreferrer">{fr ? 'Rejoindre la chaîne WhatsApp' : 'Join the WhatsApp channel'}</a></Button><Button asChild variant="outline" className="h-auto whitespace-normal py-3"><a href={TELEGRAM_CHANNEL_URL} target="_blank" rel="noreferrer">{fr ? 'Rejoindre le canal Telegram' : 'Join the Telegram channel'}</a></Button></div><a href={whatsappLink(fr ? 'fr' : 'en')} target="_blank" rel="noreferrer" className="mt-4 inline-block rounded-sm text-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">{fr ? 'Une question avant de payer ? Parlez-nous sur WhatsApp' : 'A question before paying? Talk to us on WhatsApp'}</a></div>
  </section>;
}