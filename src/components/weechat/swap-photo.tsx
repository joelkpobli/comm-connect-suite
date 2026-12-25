import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Image as ImageIcon, Loader2, Download, Film } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { PageTitle } from './shared';
import { useDemo } from './provider';
import { creditsQuery, validityQuery, fmtExpiry } from '@/lib/weechat/credits-query';
import { AI_TASK_PRICES, CHARACTER_SWAP_MAX_BYTES, CHARACTER_SWAP_MAX_SECONDS, type CharacterSwapScenery } from '@/lib/weechat/ai-pricing';
import { startCharacterSwapTask, getAiTaskStatus } from '@/lib/weechat/ai-tasks.functions';
import { isAiTaskAvailable } from '@/lib/weechat/ai-availability';
import { TalkingPhoto } from './talking-photo';

const MAX_BYTES = 5 * 1024 * 1024;

function readImage(file: File): Promise<string> {
  return new Promise((ok, ko) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > MAX_BYTES) return ko(new Error('format'));
    const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => ko(r.error); r.readAsDataURL(file);
  });
}

function Picker({ label, value, onChange }: { label: string; value: string | null; onChange: (v: string | null) => void }) {
  return <label className="grid gap-2 text-sm font-medium">{label}
    <div className="grid aspect-square place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/30">
      {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="text-muted-foreground" />}
    </div>
    <Input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { onChange(await readImage(f)); } catch { onChange(null); alert('PNG, JPG ou WEBP, 5 Mo maximum.'); } }} />
  </label>;
}

export function SwapPhotoPage() {
  const { locale } = useDemo(); const fr = locale === 'fr';
  const qc = useQueryClient();
  const points = useQuery(creditsQuery); const validity = useQuery(validityQuery);
  const [face, setFace] = useState<string | null>(null);
  const [video, setVideo] = useState<{ data: string; preview: string; seconds: number } | null>(null);
  const [scenery, setScenery] = useState<CharacterSwapScenery>('photo');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<string[] | null>(null);
  const start = useServerFn(startCharacterSwapTask), status = useServerFn(getAiTaskStatus);

  const errors: Record<string, string> = fr
    ? { insufficient: 'Points insuffisants. Rechargez un pack.', provider_billing: 'Service momentanément indisponible. Vos points ont été remboursés.', content_rejected: 'Contenu refusé par le filtre du service vidéo (photo ou vidéo non acceptée). Vos points ont été remboursés.', provider_failed: 'La création a échoué. Vos points ont été remboursés.', provider_not_configured: 'Service indisponible.', maintenance: 'Maintenance technique en cours. Aucun point n’est débité.', failed: 'Une erreur est survenue.', timeout: 'Le traitement prend trop de temps. Réessayez plus tard.', video_too_long: `Vidéo trop longue : ${CHARACTER_SWAP_MAX_SECONDS} s et 25 Mo maximum.`, video_unreadable: 'Vidéo illisible. Utilisez un fichier MP4.' }
    : { insufficient: 'Not enough points. Top up a pack.', provider_billing: 'Service temporarily unavailable. Your points were refunded.', content_rejected: 'Content rejected by the video service filter (photo or video not accepted). Your points were refunded.', provider_failed: 'Creation failed. Your points were refunded.', provider_not_configured: 'Service unavailable.', maintenance: 'Under maintenance. No points were charged.', failed: 'Something went wrong.', timeout: 'Processing is taking too long. Try again later.', video_too_long: `Video too long: ${CHARACTER_SWAP_MAX_SECONDS} s and 25 MB max.`, video_unreadable: 'Unreadable video. Use an MP4 file.' };

  async function go(input: { video: string; characterImage: string; scenery: CharacterSwapScenery }) {
    setBusy(true); setError(null); setResults(null);
    try {
      const r = await start({ data: input });
      qc.invalidateQueries({ queryKey: creditsQuery.queryKey });
      if (!r.ok) { setError(errors[r.error] ?? errors['failed'] ?? 'Erreur / Error'); return; }
      for (let i = 0; i < 240; i++) {
        await new Promise((s) => setTimeout(s, i < 5 ? 2000 : 5000));
        const s = await status({ data: { kind: 'character_swap', providerJobId: r.providerJobId } });
        if (s.state === 'completed') { setResults(('resultUrls' in s && s.resultUrls) || []); return; }
        if (s.state === 'failed') {
          qc.invalidateQueries({ queryKey: creditsQuery.queryKey });
          const rejected = 'reason' in s && typeof s.reason === 'string' && /audit|illegal|moderation/i.test(s.reason);
          setError('refunded' in s && s.refunded ? (rejected ? errors['content_rejected'] : errors['provider_failed']) ?? '' : fr ? 'Le fournisseur n’a pas terminé la création. Contactez le support avant de réessayer.' : 'The provider could not complete the creation. Contact support before retrying.'); return;
        }
      }
      setError(errors['timeout'] ?? 'Timeout');
    } catch { setError(errors['failed'] ?? 'Erreur / Error'); } finally { setBusy(false); }
  }

  async function pickVideo(f: File) {
    if (!/^video\/(mp4|quicktime)$/.test(f.type) || f.size > CHARACTER_SWAP_MAX_BYTES) { setVideo(null); setError(errors['video_too_long'] ?? '15 s max'); return; }
    const preview = URL.createObjectURL(f);
    const seconds = await new Promise<number>((ok) => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => ok(Math.ceil(v.duration || 0)); v.onerror = () => ok(0); v.src = preview; });
    if (!seconds || seconds > CHARACTER_SWAP_MAX_SECONDS) { URL.revokeObjectURL(preview); setVideo(null); setError(errors['video_too_long'] ?? '15 s max'); return; }
    const data = await new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => ko(r.error); r.readAsDataURL(f); });
    setError(null); setVideo({ data, preview, seconds });
  }

  const cost = (video?.seconds ?? 0) * AI_TASK_PRICES.characterSwapPerSecond;
  const available = isAiTaskAvailable('character_swap');

  return <><PageTitle title={fr ? 'Transformation vidéo' : 'Video transformation'} subtitle={fr ? `Remplacez la personne d’une vidéo par celle d’une photo · ${AI_TASK_PRICES.characterSwapPerSecond} points par seconde.` : `Replace the person in a video with the one in a photo · ${AI_TASK_PRICES.characterSwapPerSecond} points per second.`}
      action={<span className="rounded-full border border-border px-3 py-1 text-sm">{points.data?.totals.balance ?? '…'} points · {fmtExpiry(validity.data?.credits, !fr)}</span>} />
    {!available && <div role="status" className="mb-4 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm"><strong className="mr-2 text-primary">{fr ? 'Indisponible' : 'Unavailable'}</strong>{fr ? 'Cette création est momentanément indisponible. Aucun point n’est débité.' : 'This creation is temporarily unavailable. No points are charged.'}</div>}
    <section className="grid gap-5 rounded-2xl border border-border p-5">
      <p className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">{fr ? 'La personne de la vidéo est entièrement remplacée par celle de la photo : visage, cheveux, corps et vêtements. Elle reprend les gestes et dit les mêmes paroles ; la voix reste celle de la vidéo d’origine.' : 'The person in the video is fully replaced by the one in the photo: face, hair, body and clothes. They follow the gestures and say the same words; the voice stays the one from the original video.'}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">{fr ? `1. Votre vidéo (MP4, ${CHARACTER_SWAP_MAX_SECONDS} s max)` : `1. Your video (MP4, ${CHARACTER_SWAP_MAX_SECONDS} s max)`}
          <div className="grid aspect-square place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/30">{video ? <video src={video.preview} muted loop autoPlay playsInline className="h-full w-full object-cover" /> : <Film className="text-muted-foreground" />}</div>
          <Input type="file" accept="video/mp4,video/quicktime" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickVideo(f); }} /></label>
        <Picker label={fr ? '2. Photo du nouveau personnage (en pied, de face)' : '2. New character photo (full body, facing camera)'} value={face} onChange={setFace} />
      </div>
      <fieldset className="grid gap-2 text-sm">
        <legend className="mb-2 font-medium">{fr ? '3. Décor du résultat' : '3. Scenery of the result'}</legend>
        <RadioGroup value={scenery} onValueChange={(v) => setScenery(v === 'video' ? 'video' : 'photo')} className="flex flex-wrap gap-x-6 gap-y-3">
          <label className="flex items-center gap-2"><RadioGroupItem value="photo" className="min-h-4!" />{fr ? 'Celui de la photo' : 'The photo’s'}</label>
          <label className="flex items-center gap-2"><RadioGroupItem value="video" className="min-h-4!" />{fr ? 'Celui de la vidéo' : 'The video’s'}</label>
        </RadioGroup>
      </fieldset>
      <p className="text-xs text-muted-foreground">{fr ? 'Conseil : une seule personne bien visible dans la vidéo et sur la photo. Le traitement prend plusieurs minutes.' : 'Tip: one clearly visible person in both the video and the photo. Processing takes several minutes.'}</p>
      <p className="text-xs text-muted-foreground">{fr ? 'Utilisez uniquement des visages dont vous avez l’accord. Vos fichiers ne sont pas enregistrés par Weechat ; téléchargez le résultat dès qu’il est prêt, son lien est temporaire.' : 'Only use faces you have consent for. Weechat does not store your files; download the result as soon as it is ready, its link is temporary.'}</p>
      <Button disabled={!available || busy || !video || !face} onClick={() => { if (video && face) void go({ video: video.data, characterImage: face, scenery }); }}>
        {busy ? <><Loader2 className="animate-spin" />{fr ? 'Création en cours…' : 'Creating…'}</> : <>{fr ? 'Transformer' : 'Transform'} · {cost} points</>}</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {results && <div className="grid gap-3 sm:grid-cols-2">{results.map((u) => <div key={u} className="grid gap-2">
        <video src={u} controls className="w-full rounded-xl" />
        <Button asChild variant="outline"><a href={u} target="_blank" rel="noreferrer"><Download />{fr ? 'Télécharger' : 'Download'}</a></Button></div>)}</div>}
    </section><TalkingPhoto /></>;
}
