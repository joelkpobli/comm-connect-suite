import { Check, Info } from 'lucide-react';
import { CAMERA_STREAM_DAYS } from '@/lib/weechat/stream-pass';
import { CAMERA_STUDIO_BONUS_SECONDS } from '@/lib/weechat/studio-hours';
import { CAMERA_SWAP_GIFT_MINUTES } from '@/lib/weechat/gifts';

export function CameraBenefits({ fr, studioEnabled, giftMinutes = CAMERA_SWAP_GIFT_MINUTES }: { fr: boolean; studioEnabled: boolean; giftMinutes?: number }) {
  const hours = CAMERA_STUDIO_BONUS_SECONDS / 3600;
  const items = fr ? [
    ['Une caméra virtuelle à vie', 'Weechat Camera dans vos applications d’appel compatibles. PC Windows 10/11 requis ; pas sur téléphone ni Mac.'],
    [`${giftMinutes} minutes de Swap Live offertes`, 'Appel vidéo avec avatar en mode Visuel, ajoutées à votre solde dès l’activation.'],
    [`2 mois (${CAMERA_STREAM_DAYS} jours) de diffusion sur les réseaux offerts`, 'Weechat Streaming : une vidéo enregistrée, votre caméra ou votre écran en direct, sans points Weechat (un avatar en direct consomme des points). Accès live et clé de diffusion requis selon le réseau.'],
    ...(studioEnabled ? [[`${hours} heures de vidéos en boucle offertes`, 'Faites passer une vidéo dans Weechat Camera pendant vos appels. Solde séparé, valable 1 an ; ce ne sont pas des heures de Swap Live.']] : []),
  ] : [
    ['A lifetime virtual camera', 'Weechat Camera in compatible calling apps. Windows 10/11 PC required; not on phones or Mac.'],
    [`${giftMinutes} minutes of Swap Live included`, 'Avatar video calls in Visual mode, added to your balance on activation.'],
    [`2 months (${CAMERA_STREAM_DAYS} days) of social broadcasting included`, 'Weechat Streaming: a recorded video, your camera or your screen live, with no Weechat points (a live avatar uses points). Live access and a stream key may be required by the platform.'],
    ...(studioEnabled ? [[`${hours} hours of looping video included`, 'Play a video through Weechat Camera during calls. Separate balance, valid for 1 year; these are not Swap Live hours.']] : []),
  ];
  return <section aria-label={fr ? 'Ce que votre activation comprend' : 'What activation includes'} className="min-w-0 space-y-4">
    <h3 className="text-lg font-semibold">{fr ? 'Ce que votre activation comprend' : 'What activation includes'}</h3>
    <ul className="space-y-4">{items.map(([title, detail]) => <li key={title} className="grid grid-cols-[20px_minmax(0,1fr)] gap-3"><Check size={20} className="mt-0.5 text-primary" /><div><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detail}</p></div></li>)}</ul>
    <p className="flex items-start gap-2 rounded-lg bg-secondary p-3 text-sm leading-relaxed text-secondary-foreground"><Info size={18} className="mt-0.5 shrink-0" /><span>{fr ? 'Au-delà des minutes offertes, un pack de points est nécessaire. Les bonus sont accordés une seule fois par compte, à l’activation.' : 'Beyond the included minutes, a points pack is required. Bonuses are granted once per account, on activation.'}</span></p>
  </section>;
}