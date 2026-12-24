import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Download, BookOpen, Video, Languages, Sparkles, Image, Coins, ChevronDown, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemo } from '@/components/weechat/provider';
import { whatsappLink, WHATSAPP_DISPLAY } from '@/lib/weechat/contact';
import { pageHead } from '@/lib/weechat/metadata';
import { featureCards, usagePolicy } from '@/lib/weechat/feature-status';
import { CameraGuide } from '@/components/weechat/camera-guide';
import { SwapTips } from '@/components/weechat/swap-tips';
import { StreamGuide } from '@/components/weechat/stream-guide';
import { CameraDemos } from '@/components/weechat/camera-demos';

export const Route = createFileRoute('/telecharger')({
  head: () => { const h = pageHead('Télécharger la caméra virtuelle Windows pour WhatsApp, TikTok Live et Zoom', 'Téléchargez Weechat pour Windows : caméra virtuelle sans OBS pour appels vidéo WhatsApp Desktop, Instagram, Snapchat, Telegram, Zoom, Teams et TikTok Live Studio. Tutoriels pas à pas.'); return { meta: [...h.meta, { property: 'og:url', content: 'https://www.weechat.online/telecharger' }], links: [{ rel: 'canonical', href: 'https://www.weechat.online/telecharger' }] }; },
  component: DownloadPage,
});
const K = ({ children }: { children: string }) => <span className="dl-kbd">{children}</span>;
const apps = ['WhatsApp', 'Zoom', 'Teams', 'TikTok Live Studio'] as const;
const checks = (fr: boolean) => fr ? [
  ['Installation terminée ?', 'Vérifiez que l’installateur s’est terminé sans erreur. Cette page ne détecte pas l’installation sur votre PC.'],
  ['Application d’appel relancée ?', 'Fermez complètement WhatsApp, Zoom, Teams ou TikTok Live Studio, puis rouvrez-le pour actualiser les périphériques.'],
  ['PC redémarré ?', 'Redémarrez après l’installation si la caméra n’est pas proposée. Ce n’est pas une garantie : un pilote absent ou mal enregistré reste possible.'],
  ['Caméra absente ou image noire ?', 'Absente : vérifiez l’installation du pilote. Présente mais noire : démarrez le moteur Weechat et vérifiez son aperçu. L’ouverture de Weechat ne prouve pas que le pilote est installé.'],
  ['Toujours absente ?', 'Conservez le message de l’installateur et une capture de la liste des caméras. Réinstallez uniquement depuis le téléchargement officiel si nécessaire. Ne désactivez pas les protections Windows.'],
] : [
  ['Setup completed?', 'Check that setup finished without errors. This page does not detect installation on your PC.'],
  ['Calling app reopened?', 'Fully close WhatsApp, Zoom, Teams or TikTok Live Studio and reopen it to refresh devices.'],
  ['PC restarted?', 'Restart after setup if the camera is missing. This is not a guarantee: the driver may be absent or incorrectly registered.'],
  ['Missing camera or black image?', 'Missing: check driver installation. Present but black: start the Weechat engine and check its preview. Opening Weechat does not prove the driver is installed.'],
  ['Still missing?', 'Keep the installer message and a screenshot of the camera list. Reinstall only from the official download if needed. Do not disable Windows protections.'],
];
function DownloadPage() {
  const { locale } = useDemo(); const fr = locale === 'fr';
  const [app, setApp] = useState<typeof apps[number]>('WhatsApp'); const [open, setOpen] = useState<number | null>(null);
  const cards = featureCards(fr); const icons = { swap: Video, translation: Languages, restyle: Sparkles, photo: Image };
  const fix = checks(fr);
  const menu = app === 'Zoom' ? 'Paramètres → Vidéo / Audio' : app === 'Teams' ? 'Paramètres → Appareils' : app === 'TikTok Live Studio' ? (fr ? 'Sources → Caméra / Microphone' : 'Sources → Camera / Microphone') : (fr ? 'Réglages → Vidéo et voix (selon version)' : 'Settings → Video and voice (version dependent)');
  return <div className="dl">
    <header className="dl-hero">
      <div>
        <span className="dl-tag">Weechat · Windows 10/11</span>
        <h1 className="mt-4">{fr ? <>Changez de visage sur WhatsApp, Zoom et Teams. <span>Sans OBS.</span></> : <>Swap your face on WhatsApp, Zoom and Teams. <span>No OBS.</span></>}</h1>
        <p className="dl-lead">{fr ? 'Installez Weechat, choisissez une photo autorisée, puis sélectionnez la caméra « Weechat Camera » dans votre appli d’appel.' : 'Install Weechat, choose an authorised photo, then select the “Weechat Camera” camera in your calling app.'}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button size="lg" asChild><a href="https://github.com/joelkpobli/comm-connect-suite/releases/latest/download/Weechat-Setup.exe" target="_blank" rel="noreferrer"><Download />{fr ? 'Télécharger pour Windows' : 'Download for Windows'}</a></Button>
          <Button size="lg" variant="outline" asChild><a href="https://github.com/joelkpobli/comm-connect-suite/releases" target="_blank" rel="noreferrer">{fr ? 'Page des versions' : 'Releases page'}</a></Button>
        </div>
        <p className="dl-meta">{fr ? 'Version d’essai · 64 bits · ~151 Mo · Application gratuite · Licence Weechat Camera : 10 000 FCFA, une seule fois, à vie · Paiement Mobile Money ou carte' : 'Trial version · 64-bit · ~151 MB · Free app · Weechat Camera licence: 10,000 FCFA, one time, lifetime · Pay by Mobile Money or card'}</p>
      </div>
      <div className="dl-mock" aria-hidden="true">
        <div className="dl-mock-bar"><i /><i /><i /><span>{fr ? 'Paramètres vidéo' : 'Video settings'}</span></div>
        <div className="dl-mock-body">
          <p>{fr ? 'Caméra' : 'Camera'}</p>
          <div className="dl-mock-opt">HP HD Camera</div>
          <div className="dl-mock-opt on">Weechat Camera <Check size={16} /></div>
          <p className="mt-4">{fr ? 'Micro' : 'Microphone'}</p>
          <div className="dl-mock-opt">CABLE Output (VB-Audio)</div>
        </div>
      </div>
    </header>
    <section className="dl-quick" aria-label={fr ? 'Installation en 3 étapes' : '3-step setup'}>{(fr ? [
      ['Installer', 'Lancez Weechat-Setup.exe. Si Windows affiche un écran bleu SmartScreen, vérifiez la provenance officielle.'],
      ['Démarrer le moteur', 'Ouvrez Weechat, choisissez une photo, la bonne webcam, puis « Démarrer ».'],
      ['Choisir la caméra', 'Dans WhatsApp, Zoom ou Teams, sélectionnez « Weechat Camera ».'],
    ] : [
      ['Install', 'Run Weechat-Setup.exe. If Windows shows a blue SmartScreen screen, check the official source.'],
      ['Start the engine', 'Open Weechat, pick a photo and the right webcam, then “Start”.'],
      ['Pick the camera', 'In WhatsApp, Zoom or Teams, select “Weechat Camera”.'],
    ]).map(([t, d], i) => <article key={t} className="dl-card"><span className="dl-num">{i + 1}</span><h3>{t}</h3><p>{d}</p></article>)}</section>
    <CameraDemos fr={fr} />
    <CameraGuide fr={fr} />
    <StreamGuide fr={fr} />
    <nav className="flex flex-wrap gap-2" aria-label={fr ? 'Sommaire des guides' : 'Guide contents'}>{cards.map(c => <Button asChild key={c.id} variant="outline"><a href={`#${c.id}`}>{c.title}</a></Button>)}<Button asChild variant="outline"><a href="#guide-diffusion">{fr ? 'Diffusion en direct et en boucle' : 'Live and loop broadcasting'}</a></Button><Button asChild variant="outline"><a href="#points"><Coins />{fr ? 'Points et minutes' : 'Points and minutes'}</a></Button><Button asChild variant="outline"><a href="#depannage">{fr ? 'Dépannage' : 'Troubleshooting'}</a></Button></nav>
    <section aria-label={fr ? 'État des fonctions' : 'Feature status'} className="grid gap-3 sm:grid-cols-2">{cards.map(c => { const Icon = icons[c.id]; return <article key={c.id} className="dl-card"><Icon className="text-primary" size={24} /><h3>{c.title}</h3><p>{c.status}</p><a href={`#${c.id}`} className="mt-3 inline-flex items-center gap-2 text-sm text-primary"><BookOpen size={16} />{fr ? 'Lire le guide' : 'Read guide'}</a></article>; })}</section>
    <section id="swap"><h2>01 · Swap Live</h2><p className="dl-lead">{fr ? 'Votre avatar prend votre place dans l’appel : il suit vos gestes, vos expressions et vos mouvements de tête, dans le décor de sa photo. Votre vraie caméra reste privée.' : 'Your avatar takes your place in the call: it follows your gestures, expressions and head movements, in the setting of its photo. Your real camera stays private.'}</p>
      <div className="mt-5"><SwapTips fr={fr} /></div>
      <p className="dl-note">{fr ? 'Il vous faut : un PC Windows 10 ou 11, une webcam, une connexion Internet stable, une photo d’avatar autorisée et la licence Weechat Camera.' : 'You need: a Windows 10 or 11 PC, a webcam, a stable Internet connection, an authorised avatar photo and the Weechat Camera licence.'}</p>
      <div className="mt-5"><Button asChild><a href="https://github.com/joelkpobli/comm-connect-suite/releases/latest/download/Weechat-Setup.exe" target="_blank" rel="noreferrer"><Download />{fr ? 'Télécharger Weechat pour Windows (.exe)' : 'Download Weechat for Windows (.exe)'}</a></Button></div>
      <p className="dl-note">{fr ? 'Installateur d’essai Windows 10/11 64 bits. Python et OBS ne sont pas des étapes d’installation utilisateur. Le lien de téléchargement n’atteste pas une installation réussie.' : 'Windows 10/11 64-bit trial installer. Python and OBS are not user installation steps. The download link does not prove successful installation.'}</p>
      <div className="dl-flow">{(fr ? [
        ['Télécharger', 'Enregistrez Weechat-Setup.exe. Attendez la fin du téléchargement.'],
        ['Installer', 'Ouvrez le fichier officiel et suivez l’installateur. Vérifiez les éventuelles erreurs.'],
        ['Démarrer le moteur', 'Dans Weechat Windows, choisissez une photo autorisée puis démarrez. Vérifiez le résultat dans l’aperçu.'],
        ['Sélectionner la caméra', 'Dans votre appli d’appel, choisissez Weechat Camera. Testez avec une personne consentante.'],
      ] : [
        ['Download', 'Save Weechat-Setup.exe. Wait for the download to finish.'],
        ['Install', 'Open the official file and follow setup. Check any error messages.'],
        ['Start the engine', 'In Weechat Windows, choose an authorised photo and start. Check the result in the preview.'],
        ['Select the camera', 'In your calling app, choose Weechat Camera. Test with a consenting participant.'],
      ]).map(([t,d],i) => <article className="dl-flowstep" key={t}><span className="dl-tag">{fr ? 'Étape' : 'Step'} {i+1}</span><h3>{t}</h3><p>{d}</p></article>)}</div>
      <p className="dl-note mt-5">{fr ? 'Swap Live Visuel est décompté à 2 points par seconde, Swap Live Voix & Traduction à 5 points par seconde, depuis votre compte Weechat. Le mode Voix demande VB-Cable sur votre PC et le micro « CABLE Output » dans votre application d’appel. Une alerte vous prévient avant que votre solde soit épuisé.' : 'Swap Live Visual is billed at 2 points per second and Swap Live Voice & Translation at 5 points per second, from your Weechat account. Voice mode needs VB-Cable on your PC and the “CABLE Output” microphone in your calling app. An alert warns you before your balance runs out.'}</p>
    </section>
    <section id="translation"><span id="guide" /><h2>02 · {fr ? 'Traduction en direct' : 'Live translation'}</h2><p className="dl-lead">{fr ? 'Vous parlez dans le micro ; Weechat renvoie la voix traduite et des sous-titres. Plus de 50 langues disponibles.' : 'Speak into your microphone; Weechat returns translated speech and subtitles. More than 50 languages available.'}</p>
      <p className="dl-note">{fr ? 'Outils : compte Weechat, solde audio suffisant, Internet, micro, casque et navigateur permettant de choisir la sortie audio. VB-Cable est nécessaire pour tester l’envoi vers une autre appli sous Windows.' : 'Tools: Weechat account, sufficient audio balance, Internet, microphone, headphones and a browser supporting audio output selection. VB-Cable is needed to test output to another Windows app.'}</p>
      <div className="mt-5 flex flex-wrap gap-3"><Button asChild><Link to="/traduction"><Languages />{fr ? 'Ouvrir la traduction' : 'Open translation'}</Link></Button><Button asChild variant="outline"><a href="https://vb-audio.com/Cable/" target="_blank" rel="noreferrer">VB-Cable · {fr ? 'Site officiel' : 'Official website'}</a></Button></div>
      <div className="dl-flow">{(fr ? [
        ['Choisir les langues', 'Dans Traduction en direct : « Je parle » puis « L’autre entend ». Commencez par français → anglais.'],
        ['Choisir la sortie', 'Pour écouter : sortie habituelle et casque. Pour l’appel Windows : CABLE Input comme sortie Weechat.'],
        ['Autoriser et démarrer', 'Acceptez l’envoi de la voix à notre service de traduction et autorisez le micro. Parlez, vérifiez les sous-titres et le son.'],
        ['Régler l’appel et arrêter', 'Micro de l’appli : CABLE Output. Faites un essai court, puis arrêtez la traduction.'],
      ] : [
        ['Choose languages', 'In Live translation: “I speak” and “They hear”. Start with French → English.'],
        ['Choose output', 'For listening: normal output and headphones. For Windows calls: CABLE Input as Weechat output.'],
        ['Consent and start', 'Consent to sending speech to our translation service and allow the microphone. Speak, check subtitles and sound.'],
        ['Configure call and stop', 'Calling app microphone: CABLE Output. Make a short test, then stop translation.'],
      ]).map(([t,d],i) => <article key={t} className="dl-flowstep"><span className="dl-tag">{i+1}</span><h3>{t}</h3><p>{d}</p></article>)}</div>
      <p className="dl-note mt-5">{fr ? 'Fonctionne avec les appels audio et vidéo : votre voix traduite est envoyée à votre interlocuteur, et les sous-titres s’affichent dans Weechat.' : 'Works with audio and video calls: your translated voice is sent to your contact, and subtitles appear in Weechat.'}</p>
      <p className="dl-note">{fr ? 'Le son est envoyé à notre service de traduction avec votre consentement. Weechat n’enregistre pas le flux ; les conditions du fournisseur s’appliquent. Les sorties non compatibles ou absentes empêchent l’envoi vers l’appel.' : 'Audio is sent to our translation service with your consent. Weechat does not record the stream; provider terms apply. Unsupported or missing outputs prevent routing to the call.'}</p>
    </section>
    <section id="restyle"><h2>03 · Restyle Live</h2><p className="dl-lead">{fr ? 'Restyle signifie changer le style visuel d’une vidéo. Weechat propose des filtres webcam : noir et blanc, couleurs vives et contraste.' : 'Restyle means changing a video’s visual style. Weechat offers webcam filters: monochrome, vivid colours and contrast.'}</p>
      <div className="dl-steps mt-5"><article className="dl-card"><span className="dl-tag">{fr ? 'Disponible sans points' : 'Available without points'}</span><h3>{fr ? 'Utiliser les filtres locaux' : 'Use local filters'}</h3><ol className="list-decimal space-y-2 pl-5"><li>{fr ? 'Ouvrez Restyle Live, acceptez la caméra et activez-la.' : 'Open Restyle Live, consent to camera use and enable it.'}</li><li>{fr ? 'Choisissez un style puis ajustez intensité et contraste.' : 'Pick a style, then adjust intensity and contrast.'}</li><li>{fr ? 'Vérifiez l’aperçu puis coupez la caméra.' : 'Check the preview, then turn the camera off.'}</li></ol></article></div>
      <Button asChild variant="outline" className="mt-4"><Link to="/restyle-live"><Sparkles />{fr ? 'Ouvrir les filtres locaux' : 'Open local filters'}</Link></Button>
    </section>
    <section id="photo"><h2>04 · {fr ? 'Transformation vidéo' : 'Video transformation'}</h2><p className="dl-lead">{fr ? 'Transformez une vidéo de 15 secondes maximum avec vos points, directement sur le site ou dans l’application Windows.' : 'Transform a video of up to 15 seconds with your points, on the website or in the Windows app.'}</p><p className="dl-note">{fr ? 'Utilisez uniquement des visages dont vous détenez les droits et le consentement. En cas d’échec, vos points sont remboursés automatiquement.' : 'Only use faces you have rights and consent for. If a task fails, your points are refunded automatically.'}</p></section>
    <section id="points"><h2><Coins className="mr-2 inline" />{fr ? 'Points, minutes et compte Weechat' : 'Points, minutes and Weechat account'}</h2><div className="dl-steps"><article className="dl-card"><h3>Swap Live</h3><p>{fr ? `${usagePolicy.swapPointsPerSecond} points par seconde, décomptés par tranches de ${usagePolicy.blockSeconds} s. L’appel s’arrête proprement si votre solde est épuisé.` : `${usagePolicy.swapPointsPerSecond} points per second, billed in ${usagePolicy.blockSeconds}-second blocks. The call stops cleanly if your balance runs out.`}</p></article><article className="dl-card"><h3>{fr ? 'Traduction' : 'Translation'}</h3><p>{fr ? 'Solde de minutes audio séparé, décompté seconde par seconde pendant la traduction.' : 'Separate audio-minute balance, counted second by second during translation.'}</p></article><article className="dl-card"><h3>{fr ? 'Transformation vidéo' : 'Video transformation'}</h3><p>{fr ? '5 points par seconde, 15 secondes maximum par vidéo.' : '5 points per second, 15 seconds maximum per video.'}</p></article></div><Button asChild variant="outline" className="mt-4"><Link to="/credits">{fr ? 'Voir mes soldes et recharger' : 'View balances and top up'}</Link></Button></section>
    <section><h2>{fr ? 'Choisir les périphériques dans l’appli d’appel' : 'Choose devices in your calling app'}</h2><div className="dl-tabs" role="tablist">{apps.map(a => <Button key={a} role="tab" aria-selected={a === app} variant={a === app ? 'default' : 'outline'} onClick={() => setApp(a)}>{a}</Button>)}</div><div className="border-y border-border py-4"><p className="mb-3">{app} · {menu}</p><ol className="list-decimal space-y-3 pl-5"><li>{fr ? 'Vidéo : caméra' : 'Video: camera'} <K>Weechat Camera</K>.</li><li>{fr ? 'Voix traduite : micro' : 'Translated speech: microphone'} <K>CABLE Output</K>.</li><li>{fr ? 'Dans Weechat Traduction : sortie' : 'In Weechat Translation: output'} <K>CABLE Input</K>.</li><li>{fr ? 'Testez l’image et le son avant l’appel. Les menus varient selon les versions .' : 'Test video and audio before the call. Menus vary by version.'}</li></ol></div></section>
    <section id="depannage"><h2>{fr ? '« Weechat Camera » n’apparaît pas ?' : '“Weechat Camera” not listed?'}</h2><p className="dl-lead">{fr ? 'Vérifications manuelles, dans l’ordre. Aucune détection automatique ni taux de réussite annoncé.' : 'Manual checks, in order. No automatic detection or claimed success rate.'}</p><div className="dl-check mt-5">{fix.map(([t,d],i) => <article key={t} className="dl-card"><span className="dl-tag">{i+1}</span><h3>{t}</h3><p>{d}</p></article>)}</div></section>
    <section><h2>{fr ? 'Questions avant de demander de l’aide' : 'Questions before contacting support'}</h2>{(fr ? [
      ['L’installateur fait-il tout ?', 'Oui pour Swap Live et la caméra Weechat Camera. La traduction et la transformation vidéo sont aussi disponibles sur le site.'],
      ['Pourquoi je n’entends pas de traduction ?', 'Vérifiez le solde audio, l’autorisation micro, la connexion Internet et la sortie audio. Pour une autre appli, testez CABLE Input puis CABLE Output avec un casque.'],
      ['Windows bloque le fichier ?', 'Vérifiez sa provenance officielle. Un avertissement SmartScreen est différent d’un blocage du contrôle intelligent des applications. Ne désactivez pas une protection pour forcer l’installation ; conservez le message exact.'],
      ['Mon ordinateur est-il assez rapide ?', 'Oui : le calcul de l’avatar se fait sur nos serveurs. Une connexion Internet stable suffit.'],
    ] : [
      ['Does setup cover everything?', 'Yes for Swap Live and the Weechat Camera. Translation and video transformation are also available on the website.'],
      ['Why is no translation audible?', 'Check audio balance, microphone permission, internet connection and audio output. For another app, test CABLE Input then CABLE Output with headphones.'],
      ['Windows blocks the file?', 'Verify its official source. A SmartScreen warning differs from a Smart App Control block. Do not disable protection to force installation; keep the exact message.'],
      ['Is my computer fast enough?', 'Yes: avatar processing runs on our servers. A stable internet connection is enough.'],
    ]).map(([q,a],i) => <div className="border-b border-border py-3" key={q}><Button variant="ghost" className="h-auto w-full justify-between whitespace-normal text-left" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{q}<ChevronDown className="shrink-0" /></Button>{open === i && <p className="px-4 pb-3 text-sm leading-relaxed text-muted-foreground">{a}</p>}</div>)}</section>
    <p className="dl-warn">{fr ? 'L’envoi vers les appels mobile et macOS n’est pas pris en charge. Usage autorisé et consenti uniquement, sans usurpation ni fraude. Besoin d’aide ? Envoyez l’étape, le message exact et une capture sans données privées sur' : 'Routing to mobile and macOS calls is not supported. Authorised, consensual use only; no impersonation or fraud. Need help? Send the step, exact message and a screenshot without private information to'} <a href={whatsappLink(locale)} target="_blank" rel="noreferrer" className="underline">WhatsApp {WHATSAPP_DISPLAY}</a>.</p>
  </div>;
}
