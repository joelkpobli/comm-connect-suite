import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Camera, Check, Film, KeyRound, Mic, MousePointerClick, Play, Radio, Repeat, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Opt } from './camera-guide';

type Guide = 'replay' | 'direct' | 'loop';
type Step = { title: string; text: string; tip: string; bar: string; screen: ReactNode };
const anchors: Record<Guide, string> = { replay: 'guide-rediffusion', direct: 'guide-direct', loop: 'guide-boucle' };
const Row = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => <span className="inline-flex items-center gap-2">{icon}{children}</span>;

/** Step-by-step guides for the three broadcasts of the Windows app; wording follows the app's own buttons. */
export function StreamGuide({ fr }: { fr: boolean }) {
  const [guide, setGuide] = useState<Guide>('replay');
  // A link from the home page opens the matching guide directly.
  useEffect(() => {
    const read = () => { const hit = (Object.keys(anchors) as Guide[]).find(g => window.location.hash === `#${anchors[g]}`); if (hit) setGuide(hit); };
    read(); window.addEventListener('hashchange', read); return () => window.removeEventListener('hashchange', read);
  }, []);
  const t = <T,>(f: T, e: T): T => fr ? f : e;
  const account: Step = { bar: t('Weechat · Compte', 'Weechat · Account'), title: t('Connectez-vous et activez Weechat Camera', 'Sign in and activate Weechat Camera'),
    text: t('Ouvrez Weechat sur votre PC et connectez-vous. Weechat Camera doit être activée : elle offre 2 mois de lives avec Weechat Streaming.', 'Open Weechat on your PC and sign in. Weechat Camera must be activated: it offers 2 months of lives with Weechat Streaming.'),
    tip: t('Ensuite : pass de 7 jours, 30 jours ou 1 an.', 'Afterwards: 7-day, 30-day or 1-year pass.'),
    screen: <><Opt on>{t('Compte connecté', 'Signed in')}</Opt><Opt on>{t('Weechat Camera activée', 'Weechat Camera activated')}</Opt><p className="cg-small">{t('Diffusion illimitée jusqu’au…', 'Unlimited broadcasting until…')}</p></> };
  const key: Step = { bar: t('Votre plateforme · Direct', 'Your platform · Live'), title: t('Copiez l’adresse et la clé de diffusion', 'Copy the stream address and key'),
    text: t('Sur YouTube, Facebook, TikTok ou Twitch, ouvrez les réglages du direct. Copiez « l’adresse de diffusion » (elle commence par rtmp://) et la « clé de diffusion ».', 'On YouTube, Facebook, TikTok or Twitch, open the live settings. Copy the “stream address” (it starts with rtmp://) and the “stream key”.'),
    tip: t('La clé est personnelle : ne la montrez à personne.', 'The key is personal: never show it to anyone.'),
    screen: <><p className="cg-small">{t('Adresse de diffusion', 'Stream address')}</p><div className="sg-field">rtmp://…</div><p className="cg-small">{t('Clé de diffusion', 'Stream key')}</p><div className="sg-field"><Row icon={<KeyRound size={14} />}>••••••••••••</Row></div></> };
  const where: Step = { bar: t('Weechat · Plateformes', 'Weechat · Platforms'), title: t('Ajoutez vos destinations', 'Add your destinations'),
    text: t('Cliquez « Plateformes », puis « Configurer » à côté du réseau voulu. Suivez les étapes, collez la clé (et l’adresse si elle est demandée), puis « Enregistrer ». Cochez les destinations à utiliser.', 'Click “Plateformes” (platforms), then “Configurer” next to the network. Follow the steps, paste the key (and the address if asked), then “Enregistrer” (save). Tick the destinations to use.'),
    tip: t('L’adresse est déjà remplie pour plusieurs plateformes, dont YouTube, Facebook et Twitch.', 'The address is already filled in for several platforms, including YouTube, Facebook and Twitch.'),
    screen: <><Opt on>YouTube · {t('clé', 'key')} …4f2a</Opt><Opt on>Facebook · {t('clé', 'key')} …9c1d</Opt><Opt>TikTok · Configurer</Opt></> };
  const format = (extra: string): Step => ({ bar: t('Weechat · Format', 'Weechat · Format'), title: t('Choisissez le format et la netteté', 'Choose the format and sharpness'),
    text: t(`Format « Paysage · 16:9 » pour YouTube et Facebook, « Portrait · 9:16 » pour TikTok et les téléphones. Netteté : 720p, ou 1080p avec une connexion rapide.${extra}`, `“Landscape · 16:9” for YouTube and Facebook, “Portrait · 9:16” for TikTok and phones. Sharpness: 720p, or 1080p on a fast connection.${extra}`),
    tip: t('En cas de coupures, revenez à 720p.', 'If the stream stutters, go back to 720p.'),
    screen: <><Opt on>{t('Paysage · 16:9', 'Landscape · 16:9')}</Opt><Opt>{t('Portrait · 9:16', 'Portrait · 9:16')}</Opt><Opt on>Standard 720p</Opt></> });
  const start = (text: string, tip: string): Step => ({ bar: t('Weechat · Weechat Streaming', 'Weechat · Weechat Streaming'), title: t('Cliquez « Lancer le live »', 'Click “Lancer le live” (go live)'), text, tip,
    screen: <><div className="cg-start"><Play size={15} />Lancer le live</div><p className="cg-small mt-3">{t('● EN DIRECT sur 2 destinations', '● LIVE on 2 destinations')}</p></> });

  const guides: Record<Guide, { name: string; about: ReactNode; needs: string[]; steps: Step[] }> = {
    replay: { name: t('Live avec une vidéo', 'Recorded video live'),
      about: t(<><strong>À utiliser quand</strong> vous avez déjà une vidéo prête (culte, émission, formation, présentation) et que vous voulez qu’elle passe sur vos pages comme un direct, même si vous n’êtes pas devant le PC.</>, <><strong>Use it when</strong> you already have a finished video (service, show, course, presentation) and want it to air on your pages as a live broadcast, even when you are away from the PC.</>),
      needs: fr ? ['Une vidéo dont vous avez les droits', 'Un PC allumé et connecté à Internet pendant toute la diffusion', 'L’adresse et la clé de diffusion de chaque plateforme'] : ['A video you own the rights to', 'A PC switched on and online for the whole broadcast', 'The stream address and key of each platform'],
      steps: [account,
        { bar: t('Weechat · Weechat Streaming', 'Weechat · Weechat Streaming'), title: t('Importez la vidéo', 'Import the video'),
          text: t('Dans le menu de gauche, ouvrez « Weechat Streaming », puis cliquez « Importer une vidéo » et sélectionnez votre fichier.', 'In the left menu, open “Weechat Streaming”, then click “Importer une vidéo” (import a video) and select your file.'),
          tip: t('L’aperçu montre la première image de la vidéo.', 'The preview shows the first frame of the video.'),
          screen: <><Opt on><Row icon={<Film size={15} />}>{t('emission.mp4', 'show.mp4')}</Row></Opt><Opt><Row icon={<Repeat size={15} />}>{t('Recommence à la fin', 'Restarts at the end')}</Row></Opt></> },
        format(''), key, where,
        start(t('La vidéo part sur toutes les destinations cochées et recommence toute seule à la fin. Vos spectateurs voient la mention « en direct » de la plateforme. Pour terminer, cliquez « Arrêter le live ».', 'The video goes to every ticked destination and restarts by itself at the end. Your viewers see the platform’s “live” label. To finish, click “Arrêter le live” (stop).'),
          t('Laissez Weechat ouvert et le PC allumé.', 'Keep Weechat open and the PC on.'))] },
    direct: { name: t('Live caméra, écran ou avatar', 'Camera, screen or avatar live'),
      about: t(<><strong>À utiliser quand</strong> l’événement se passe maintenant : vous filmez avec votre caméra, ou vous montrez l’écran de votre PC, et vous parlez dans votre micro.</>, <><strong>Use it when</strong> the event is happening now: you film with your camera, or show your PC screen, and speak into your microphone.</>),
      needs: fr ? ['Une caméra branchée au PC, ou simplement l’écran du PC', 'Un micro (facultatif)', 'L’adresse et la clé de diffusion de chaque plateforme', 'Pour un live avec avatar : des points (2 par seconde)'] : ['A camera plugged into the PC, or simply the PC screen', 'A microphone (optional)', 'The stream address and key of each platform', 'For a live with an avatar: points (2 per second)'],
      steps: [account,
        { bar: t('Weechat · Weechat Streaming', 'Weechat · Weechat Streaming'), title: t('Choisissez la source et le micro', 'Choose the source and microphone'),
          text: t('Dans « Weechat Streaming », cliquez « Activer la caméra » ou « Partager l’écran du PC », puis choisissez votre micro. Pour un avatar : activez la caméra, choisissez l’avatar à gauche, « Appliquer la scène », puis lancez le live quand l’avatar apparaît.', 'In “Weechat Streaming”, click “Activer la caméra” (camera) or “Partager l’écran du PC” (screen), then pick your microphone. For an avatar: turn the camera on, pick the avatar on the left, “Appliquer la scène” (apply scene), then go live once the avatar appears.'),
          tip: t('Plusieurs webcams ? Choisissez-la sous « Choisir la webcam ».', 'Several webcams? Pick one under “Choisir la webcam”.'),
          screen: <><Opt on><Row icon={<Camera size={15} />}>{t('Activer la caméra', 'Camera')}</Row></Opt><Opt>{t('Partager l’écran du PC', 'Share the PC screen')}</Opt><Opt on><Row icon={<Mic size={15} />}>{t('Micro du casque', 'Headset microphone')}</Row></Opt></> },
        format(''), key, where,
        start(t('Ce que filme la caméra, ou ce qui s’affiche sur l’écran, part en temps réel sur toutes les destinations cochées. Pour terminer, cliquez « Arrêter le live ».', 'What the camera films, or what the screen shows, goes out in real time to every ticked destination. To finish, click “Arrêter le live” (stop).'),
          t('Faites un court essai avant un événement important.', 'Run a short test before an important event.'))] },
    loop: { name: t('Diffusion en boucle (appels)', 'Loop broadcast (calls)'),
      about: t(<><strong>À utiliser quand</strong> vous voulez montrer une vidéo prête à la place de votre webcam dans un appel WhatsApp, Zoom ou Teams. Cette fonction n’envoie rien sur les réseaux : elle passe par « Weechat Camera ».</>, <><strong>Use it when</strong> you want to show a finished video instead of your webcam in a WhatsApp, Zoom or Teams call. Nothing is sent to social networks: it goes through “Weechat Camera”.</>),
      needs: fr ? ['Weechat Camera activée', 'Du temps de boucle (72 h à l’activation, puis Pass Weechat Streaming)', 'Une vidéo MP4, de préférence horizontale 16:9', 'VB-Cable pour envoyer le son de la vidéo dans l’appel'] : ['Weechat Camera activated', 'Loop time (72 h on activation, then a Weechat Streaming pass)', 'An MP4 video, preferably horizontal 16:9', 'VB-Cable to send the video’s sound into the call'],
      steps: [
        { bar: t('Weechat · Diffusion en boucle', 'Weechat · Loop broadcast'), title: t('Choisissez votre vidéo', 'Choose your video'),
          text: t('Dans le menu de gauche, ouvrez « Diffusion en boucle (appels) », cliquez « Choisir une vidéo », puis réglez le cadrage et la netteté.', 'In the left menu, open “Loop broadcast”, click “Choose a video”, then set framing and sharpness.'),
          tip: t('Image floue en appel ? Essayez l’autre netteté.', 'Blurry in calls? Try the other sharpness.'),
          screen: <><Opt on><Row icon={<Film size={15} />}>presentation.mp4</Row></Opt><Opt>{t('Cadrage', 'Framing')}</Opt><Opt>Standard 720p</Opt></> },
        { bar: t('Weechat · Son de la vidéo', 'Weechat · Video sound'), title: t('Réglez le son', 'Set the sound'),
          text: t('Dans « Son de la vidéo », choisissez « CABLE Input » pour que l’autre personne entende la vidéo. Cochez « Entendre aussi le son sur ce PC » pour l’écouter vous-même.', 'Under “Video sound”, choose “CABLE Input” so the other person hears the video. Tick “Also hear the sound on this PC” to listen yourself.'),
          tip: t('Sans son : choisissez « Couper le son ».', 'No sound: choose “Mute”.'),
          screen: <><Opt on>CABLE Input (VB-Audio)</Opt><Opt on>{t('Entendre aussi le son sur ce PC', 'Also hear the sound on this PC')}</Opt></> },
        { bar: t('Weechat · Aperçu', 'Weechat · Preview'), title: t('Vérifiez avec l’aperçu gratuit', 'Check with the free preview'),
          text: t('Cliquez « Aperçu avec le son (gratuit) » : la vidéo et son son sont joués sur votre PC seulement. Rien n’est diffusé et rien n’est décompté.', 'Click “Preview with sound (free)”: the video and its sound play on your PC only. Nothing is broadcast and nothing is charged.'),
          tip: t('Corrigez le cadrage avant de diffuser.', 'Fix the framing before broadcasting.'),
          screen: <><div className="cg-start"><Play size={15} />{t('Aperçu avec le son (gratuit)', 'Preview with sound (free)')}</div><p className="cg-small mt-3">{t('● APERÇU sur ce PC', '● PREVIEW on this PC')}</p></> },
        { bar: t('Weechat · Diffusion', 'Weechat · Broadcast'), title: t('Cliquez « Diffuser en boucle »', 'Click “Loop broadcast”'),
          text: t('La vidéo entre dans Weechat Camera et recommence toute seule. Le décompte commence à ce moment-là et s’arrête quand vous arrêtez la diffusion.', 'The video enters Weechat Camera and restarts by itself. Charging starts at that moment and stops when you stop the broadcast.'),
          tip: t('Votre solde s’affiche sous le bouton.', 'Your balance is shown under the button.'),
          screen: <><div className="cg-start"><Repeat size={15} />{t('Diffuser en boucle', 'Loop broadcast')}</div><p className="cg-small mt-3">{t('● Weechat Camera active', '● Weechat Camera active')}</p></> },
        { bar: t('WhatsApp · Paramètres', 'WhatsApp · Settings'), title: t('Réglez votre application d’appel', 'Set up your calling app'),
          text: t('Dans WhatsApp, Zoom ou Teams, choisissez la caméra « Weechat Camera » et le micro « CABLE Output ». Votre interlocuteur voit et entend la vidéo.', 'In WhatsApp, Zoom or Teams, choose the “Weechat Camera” camera and the “CABLE Output” microphone. The other person sees and hears the video.'),
          tip: t('Caméra absente ? Fermez puis rouvrez l’application d’appel.', 'Camera missing? Close and reopen the calling app.'),
          screen: <><Opt on><Row icon={<Video size={15} />}>Weechat Camera</Row></Opt><Opt on><Row icon={<Mic size={15} />}>CABLE Output (VB-Audio)</Row></Opt></> },
      ] },
  };
  const g = guides[guide];
  return <section id="guide-diffusion" aria-labelledby="guide-diffusion-title">
    {(Object.keys(anchors) as Guide[]).map(k => <span key={k} id={anchors[k]} className="sg-anchor" />)}
    <h2 id="guide-diffusion-title">{t('Guides pas à pas : diffuser avec Weechat', 'Step-by-step guides: broadcasting with Weechat')}</h2>
    <p className="dl-lead">{t('Trois façons de diffuser. Choisissez ce que vous voulez faire, puis suivez les étapes dans l’ordre.', 'Three ways to broadcast. Choose what you want to do, then follow the steps in order.')}</p>
    <div className="sg-compare">{[
      [Radio, guides.replay.name, t('Une vidéo enregistrée passe sur vos réseaux comme un direct.', 'A recorded video airs on your networks as a live broadcast.')],
      [Camera, guides.direct.name, t('Votre caméra ou votre écran part en temps réel sur vos réseaux.', 'Your camera or screen goes out to your networks in real time.')],
      [Repeat, guides.loop.name, t('Une vidéo remplace votre webcam dans un appel.', 'A video replaces your webcam in a call.')],
    ].map(([Icon, name, text]) => { const I = Icon as typeof Radio; return <article key={name as string} className="dl-card"><I className="text-primary" size={22} /><h3>{name as string}</h3><p>{text as string}</p></article>; })}</div>
    <div className="sg-tabs" role="group" aria-label={t('Choisir un guide', 'Choose a guide')}>
      {(Object.keys(guides) as Guide[]).map(k => <Button key={k} variant={k === guide ? 'default' : 'outline'} aria-pressed={k === guide} onClick={() => setGuide(k)}>{guides[k].name}</Button>)}
    </div>
    <p className="sg-about">{g.about}</p>
    <ul className="sg-needs" aria-label={t('Ce qu’il vous faut', 'What you need')}>{g.needs.map(n => <li key={n}><Check size={16} />{n}</li>)}</ul>
    <ol className="cg-grid">{g.steps.map((s, i) => <li key={s.title} className="cg-step">
      <div className="mb-3 flex min-w-0 items-center gap-3"><span className="dl-num shrink-0">{i + 1}</span><h3 className="min-w-0 font-bold">{s.title}</h3></div>
      <div className="dl-mock" aria-hidden="true"><div className="dl-mock-bar"><i /><i /><i /><span>{s.bar}</span></div><div className="dl-mock-body">{s.screen}</div></div>
      <p className="cg-text">{s.text}</p>
      <p className="cg-tip"><MousePointerClick size={14} className="shrink-0" />{s.tip}</p>
    </li>)}</ol>
    {guide !== 'loop' && <p className="cg-text">{t('Période de diffusion terminée ? Le Pass Weechat Streaming se trouve sur la page Recharge. ', 'Broadcasting period over? The Weechat Streaming pass is on the Top-up page. ')}<Link to="/credits" hash="studio" className="text-primary underline">{t('Voir les pass', 'See the passes')}</Link></p>}
  </section>;
}
