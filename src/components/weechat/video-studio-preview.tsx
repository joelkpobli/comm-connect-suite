import { useEffect, useState } from 'react';
import { getRouteApi, Link } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, Check, Film, ImagePlus, LockKeyhole, MessageSquareText, Scissors, ShieldCheck, Sparkles, Upload, WandSparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDemo } from './provider';
import { previewClipDuration, proposedVideoPacks } from '@/lib/weechat/video-studio-preview';

const route = getRouteApi('/studio-creation');

function LocalPhoto({ label }: { label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const { locale } = useDemo();
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return <label className="grid min-w-0 gap-3 text-sm font-medium">{label}
    <span className="grid aspect-[4/3] place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-background">
      {url ? <img src={url} alt={label} className="h-full w-full object-contain" /> : <ImagePlus className="text-muted-foreground" size={32} />}
    </span>
    <Input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => {
      const file = e.target.files?.[0]; if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024) { setError(true); return; }
      setError(false); setUrl(URL.createObjectURL(file));
    }} />
    {error && <span role="alert" className="text-destructive">{locale === 'fr' ? 'JPG, PNG ou WEBP · 5 Mo maximum.' : 'JPG, PNG or WEBP · 5 MB maximum.'}</span>}
  </label>;
}

export function VideoStudioPreview() {
  const { locale } = useDemo(); const fr = locale === 'fr';
  const search = route.useSearch();
  const tool = search.outil === 'photo' || search.outil === 'texte' ? search.outil : 'remplacer';
  const [video, setVideo] = useState<{ url: string; name: string; duration: number } | null>(null);
  const [start, setStart] = useState(0); const [end, setEnd] = useState(0);
  const [length, setLength] = useState(5);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);
  const selected = video ? previewClipDuration(video.duration, start, end) : 0;
  const tabs = [
    { id: 'remplacer', icon: WandSparkles, name: fr ? 'Remplacer un personnage' : 'Replace a character', detail: fr ? 'Une vidéo + une photo' : 'One video + one photo' },
    { id: 'photo', icon: MessageSquareText, name: fr ? 'Photo parlante' : 'Talking photo', detail: fr ? 'Un portrait + votre message' : 'One portrait + your message' },
    { id: 'texte', icon: Sparkles, name: fr ? 'Texte en vidéo' : 'Text to video', detail: fr ? 'Décrivez votre scène' : 'Describe your scene' },
  ];

  async function pick(file: File) {
    setError(null);
    if (!/^video\/(mp4|quicktime)$/.test(file.type) || file.size > 100 * 1024 * 1024) {
      setError(fr ? 'Choisissez une vidéo MP4 ou MOV de 100 Mo maximum.' : 'Choose an MP4 or MOV video up to 100 MB.'); return;
    }
    const url = URL.createObjectURL(file);
    const duration = await new Promise<number>(resolve => {
      const v = document.createElement('video');
      v.preload = 'metadata'; v.onloadedmetadata = () => { const d = v.duration; v.removeAttribute('src'); v.load(); resolve(d); };
      v.onerror = () => resolve(0); v.src = url;
    });
    if (!Number.isFinite(duration) || duration < 3) { URL.revokeObjectURL(url); setError(fr ? 'Vidéo illisible ou de moins de 3 secondes.' : 'Unreadable video or shorter than 3 seconds.'); return; }
    setVideo({ url, name: file.name, duration }); setStart(0); setEnd(Math.min(30, duration));
  }

  return <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
    <Link to="/" className="mb-7 inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft size={16} />{fr ? 'Retour à Weechat' : 'Back to Weechat'}</Link>
    <header className="mb-8 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
      <div><p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">{fr ? 'Votre prochain espace créatif' : 'Your upcoming creative space'}</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{fr ? 'Studio création vidéo' : 'Video creation studio'}</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">{fr ? 'Vos idées, vos personnages, vos histoires. Un parcours simple, du fichier au résultat.' : 'Your ideas, characters and stories. A simple journey from file to result.'}</p></div>
      <span className="w-fit rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm text-primary">{fr ? 'Aperçu · Bientôt disponible' : 'Preview · Coming soon'}</span>
    </header>
    <p role="status" className="mb-6 flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground"><ShieldCheck size={20} className="shrink-0 text-primary" />{fr ? 'Maquette interactive : vos fichiers restent sur cet appareil. Aucune génération, aucun envoi, aucun débit. Les tarifs par création restent à valider.' : 'Interactive preview: files stay on this device. No generation, upload or charge. Per-creation prices are still being validated.'}</p>
    <nav aria-label={fr ? 'Outils de création' : 'Creation tools'} className="mb-6 grid gap-3 md:grid-cols-3">{tabs.map(t => <Link key={t.id} to="/studio-creation" search={{ outil: t.id }} aria-current={tool === t.id ? 'page' : undefined} className={`flex items-center gap-3 rounded-xl border p-4 ${tool === t.id ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}><t.icon size={22} className="shrink-0 text-primary" /><span><strong className="block text-sm">{t.name}</strong><span className="text-xs text-muted-foreground">{t.detail}</span></span></Link>)}</nav>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="mb-5 flex items-center gap-3 text-lg font-semibold"><span className="grid size-7 place-items-center rounded-full bg-primary/10 text-sm text-primary">1</span>{tool === 'remplacer' ? (fr ? 'Votre vidéo de référence' : 'Your reference video') : tool === 'photo' ? (fr ? 'Votre portrait et votre message' : 'Your portrait and message') : (fr ? 'Imaginez votre scène' : 'Imagine your scene')}</h2>
        {tool === 'remplacer' ? <>
          <div className="grid aspect-video place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-background">
            {video ? <video key={video.url} src={video.url} controls playsInline preload="metadata" className="h-full w-full object-contain" /> : <div className="grid justify-items-center gap-3 p-4 text-center"><Upload size={32} className="text-primary" /><p className="text-sm">{fr ? 'Un dialogue, une danse, une présentation…' : 'A dialogue, dance or presentation…'}</p><small className="text-muted-foreground">{fr ? 'Une seule personne · MP4 ou MOV · 100 Mo max' : 'One person · MP4 or MOV · 100 MB max'}</small></div>}
          </div>
          <label className="mt-4 grid gap-2 text-sm font-medium">{fr ? 'Choisir la vidéo' : 'Choose video'}<Input type="file" accept="video/mp4,video/quicktime" onChange={e => { const f = e.target.files?.[0]; if (f) void pick(f); }} /></label>
          {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
          {video && <div className="mt-4 rounded-xl border border-border p-4"><p className="mb-3 break-all text-sm">{video.name} · {video.duration.toFixed(1)} s</p><p className="mb-4 flex gap-2 text-sm text-primary"><Scissors size={16} />{fr ? 'Choisissez votre extrait (30 s maximum)' : 'Choose your clip (up to 30 s)'}</p><div className="grid grid-cols-2 gap-3"><label className="grid gap-2 text-sm">{fr ? 'Début (secondes)' : 'Start (seconds)'}<Input type="number" min={0} max={video.duration} step={0.1} value={start} onChange={e => { const n = Math.max(0, Math.min(video.duration - 3, Number(e.target.value) || 0)); setStart(n); setEnd(Math.min(video.duration, Math.max(n + 3, Math.min(end, n + 30)))); }} /></label><label className="grid gap-2 text-sm">{fr ? 'Fin (secondes)' : 'End (seconds)'}<Input type="number" min={start + 3} max={Math.min(video.duration, start + 30)} step={0.1} value={end} onChange={e => setEnd(Math.min(video.duration, start + 30, Math.max(start + 3, Number(e.target.value) || 0)))} /></label></div><p className="mt-3 text-xs text-muted-foreground">{fr ? 'Sélection locale uniquement : le fichier n’est pas encore découpé.' : 'Local selection only: the file has not been trimmed.'}</p></div>}
          <div className="mt-6 border-t border-border pt-6"><h2 className="mb-4 text-lg font-semibold">{fr ? '2. Votre nouveau personnage' : '2. Your new character'}</h2><div className="max-w-xs"><LocalPhoto label={fr ? 'Photo du personnage · JPG, PNG, WEBP' : 'Character photo · JPG, PNG, WEBP'} /></div><p className="mt-4 text-sm text-muted-foreground">{fr ? 'Un personnage bien visible, de face. Le remplacement de plusieurs personnes et le choix des vêtements ne sont pas encore confirmés.' : 'One clearly visible character, facing the camera. Multi-person replacement and clothing controls are not yet confirmed.'}</p></div>
        </> : tool === 'photo' ? <div className="grid gap-5 sm:grid-cols-2"><LocalPhoto label={fr ? 'Choisir le portrait' : 'Choose portrait'} /><label className="grid content-start gap-3 text-sm font-medium">{fr ? 'Le message à prononcer' : 'Message to speak'}<textarea maxLength={1000} className="min-h-48 rounded-xl border border-input bg-background p-3 focus-visible:outline-2 focus-visible:outline-primary" placeholder={fr ? 'Bonjour et bienvenue…' : 'Hello and welcome…'} /><span className="text-xs font-normal text-muted-foreground">{fr ? 'Voix, langues et durées seront proposées après validation du service.' : 'Voices, languages and lengths will be offered after service validation.'}</span></label></div> : <label className="grid gap-3 text-sm font-medium">{fr ? 'Décrivez la vidéo à créer' : 'Describe the video to create'}<textarea maxLength={2000} className="min-h-48 rounded-xl border border-input bg-background p-3 focus-visible:outline-2 focus-visible:outline-primary" placeholder={fr ? 'Un musicien joue au coucher du soleil, la caméra avance doucement…' : 'A musician plays at sunset, the camera slowly moves forward…'} /><span className="text-xs font-normal text-muted-foreground">{fr ? 'Scènes, produits, paysages, histoires : décrivez le sujet et son action.' : 'Scenes, products, landscapes, stories: describe the subject and action.'}</span></label>}
        {tool !== 'remplacer' && <label className="mt-5 grid gap-2 text-sm font-medium">{fr ? 'Durée souhaitée' : 'Desired length'}<select className="h-11 rounded-md border border-input bg-background px-3" value={length} onChange={e => setLength(Number(e.target.value))}>{[5, 10, 15, 30].map(n => <option key={n} value={n}>{n} {fr ? 'secondes' : 'seconds'}</option>)}</select><small className="font-normal text-muted-foreground">{fr ? 'Choix illustratifs. Toutes ces durées ne sont pas confirmées pour cet outil.' : 'Illustrative choices. Not all lengths are confirmed for this tool.'}</small></label>}
        <label className="mt-6 flex items-start gap-3 text-sm text-muted-foreground"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1 size-4 shrink-0 accent-primary" />{fr ? 'Je dispose des droits et des accords nécessaires pour utiliser ces images et cette vidéo. Je signalerai les contenus générés par IA.' : 'I have the necessary rights and consent to use these images and video. I will label AI-generated content.'}</label>
      </section>
      <aside className="grid gap-5 lg:sticky lg:top-6">
        <section className="rounded-2xl border border-primary/30 bg-card p-5"><h2 className="mb-5 text-lg font-semibold">{fr ? 'Votre création' : 'Your creation'}</h2><dl className="grid gap-4 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">{fr ? 'Durée sélectionnée' : 'Selected length'}</dt><dd>{tool === 'remplacer' ? selected ? `${selected.toFixed(1)} s` : '—' : `${length} s`}</dd></div><div className="flex justify-between gap-3 border-t border-border pt-4"><dt className="text-muted-foreground">{fr ? 'Coût en jetons' : 'Token cost'}</dt><dd className="text-primary">{fr ? 'À confirmer' : 'To be confirmed'}</dd></div></dl><Button disabled className="mt-6 w-full"><LockKeyhole size={16} />{fr ? 'Création bientôt disponible' : 'Creation coming soon'}</Button><p className="mt-3 text-xs leading-relaxed text-muted-foreground">{fr ? 'Le prix exact sera affiché avant confirmation. Aucun jeton n’est consommé dans cet aperçu.' : 'The exact price will be shown before confirmation. This preview consumes no tokens.'}</p></section>
        <section className="rounded-2xl border border-border p-5"><h2 className="mb-4 text-sm font-semibold">{fr ? 'Aperçu du résultat' : 'Result preview'}</h2><div className="grid aspect-video place-items-center rounded-xl bg-muted/40"><Film size={28} className="text-muted-foreground" /></div><p className="mt-3 text-xs leading-relaxed text-muted-foreground">{fr ? 'Votre vidéo finale apparaîtra ici. Aucun exemple artificiel n’est présenté comme un résultat réel.' : 'Your final video will appear here. No artificial example is presented as a real result.'}</p></section>
      </aside>
    </div>
    <section className="mt-12 border-t border-border pt-8"><div className="mb-6"><p className="text-xs uppercase tracking-widest text-primary">{fr ? 'Nouvelle grille · Présentation uniquement' : 'New packs · Presentation only'}</p><h2 className="mt-3 text-2xl font-semibold">{fr ? 'Des jetons, à utiliser à votre façon' : 'Tokens to use your way'}</h2><p className="mt-3 text-sm text-muted-foreground">{fr ? 'Pas de nombre de vidéos imposé. Les bonus de vos packs Swap Live restent inchangés. Ces nouvelles offres ne sont pas encore en vente.' : 'No imposed video quota. Your Swap Live pack bonuses stay unchanged. These new offers are not on sale yet.'}</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{proposedVideoPacks.map((p, i) => <article key={p.name} className={`relative grid gap-4 rounded-xl border bg-card p-5 ${i === 1 ? 'border-primary' : 'border-border'}`}><h3 className="font-semibold">{p.name}</h3><p className="text-2xl font-semibold">{new Intl.NumberFormat(fr ? 'fr-FR' : 'en-US').format(p.xof)} <small className="text-xs font-normal text-muted-foreground">FCFA</small></p><div><p className="text-lg font-semibold text-primary">{p.base + p.bonus} {fr ? 'jetons IA' : 'AI tokens'}</p><p className="mt-1 text-xs text-muted-foreground">{p.bonus ? `${p.base} + ${p.bonus} ${fr ? 'offerts' : 'bonus'}` : fr ? 'Pour découvrir à votre rythme' : 'Explore at your own pace'}</p></div><p className="flex gap-2 text-xs text-muted-foreground"><Check size={14} />{fr ? 'Validité prévue : 365 jours' : 'Planned validity: 365 days'}</p><span className="rounded-md bg-muted px-3 py-2 text-center text-xs text-muted-foreground">{fr ? 'Offre en préparation' : 'Offer in preparation'}</span></article>)}</div></section>
    <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground"><ArrowRight size={16} />{fr ? 'La présentation avant / après sera ajoutée après un essai réel validé.' : 'Before / after presentation will be added after a validated real test.'}</p>
  </div>;
}