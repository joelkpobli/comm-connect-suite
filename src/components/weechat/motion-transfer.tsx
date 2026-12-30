import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Clapperboard, Plus, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDemo } from './provider';
import { PageTitle } from './shared';
import { supabase } from '@/integrations/supabase/client';
import { useSessionUser } from '@/hooks/use-session';
import { creditsQuery } from '@/lib/weechat/credits-query';
import { createMotionVideo, getMotionJobs, getMotionStatus } from '@/lib/weechat/motion-transfer.functions';
import { motionJobsQuery } from '@/lib/weechat/motion-query';
import { motionCopy } from '@/lib/weechat/motion-copy';
import { motionModes, motionQuote, MOTION_IMAGE_BYTES, MOTION_VIDEO_BYTES, type MotionMode, type MotionBackground, type MotionJob, type MotionInput } from '@/lib/weechat/motion-transfer';

type Photo = { file: File | null; url: string; target: string };
const emptyPhoto = (): Photo => ({ file: null, url: '', target: '' });
export function MotionTransferPage() {
  const { locale } = useDemo(); const en = locale === 'en'; const c = motionCopy[locale];
  const user = useSessionUser(); const qc = useQueryClient();
  const initial = useSuspenseQuery(motionJobsQuery);
  const points = useQuery(creditsQuery);
  const [mode, setMode] = useState<MotionMode>('standard');
  const [video, setVideo] = useState<{ file: File; url: string } | null>(null);
  const [duration, setDuration] = useState(0); const [mediaError, setMediaError] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([emptyPhoto()]);
  const [background, setBackground] = useState<MotionBackground>('original');
  const [consent, setConsent] = useState(false);
  const latest = useRef(photos); latest.current = photos;
  useEffect(() => () => { latest.current.forEach(p => { if (p.url) URL.revokeObjectURL(p.url); }); }, []);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);
  const current = motionModes[mode];
  let quote: ReturnType<typeof motionQuote> | null = null;
  try { if (duration) quote = motionQuote(mode, duration, photos.length); } catch { /* Show mode-specific limits below. */ }
  const balance = points.data?.totals.balance;
  const start = useServerFn(createMotionVideo), status = useServerFn(getMotionStatus);
  const creation = useMutation({
    mutationFn: async () => {
      if (!video || !quote || !user || !consent) throw new Error('invalid_media');
      const id = crypto.randomUUID(); const root = `${user.id}/${id}`;
      const paths: string[] = [];
      // Upload only after explicit consent; no retry on an ambiguous generation request.
      const upload = async (path: string, file: File, type: string) => {
        const r = await supabase.storage.from('motion-transfer').upload(path, file, { contentType: type, upsert: false });
        if (r.error) throw new Error('upload_failed'); paths.push(path);
      };
      const videoPath = `${root}/video.${/\.mov$/i.test(video.file.name) ? 'mov' : 'mp4'}`;
      const inputPhotos: MotionInput['photos'] = [];
      try {
        await upload(videoPath, video.file, /\.mov$/i.test(video.file.name) ? 'video/quicktime' : 'video/mp4');
        for (const [i, p] of photos.entries()) {
          if (!p.file) throw new Error('upload_failed');
          const ext = p.file.type === 'image/png' ? 'png' : p.file.type === 'image/webp' ? 'webp' : 'jpg';
          const path = `${root}/photo-${i + 1}.${ext}`;
          await upload(path, p.file, p.file.type); inputPhotos.push({ path, target: p.target.trim() });
        }
      } catch (e) { if (paths.length) await supabase.storage.from('motion-transfer').remove(paths); throw e; }
      const result = await start({ data: { id, mode, videoPath, photos: inputPhotos, background: mode === 'animation' ? background : 'original', expectedCost: quote.cost, consent: true } });
      if (!result.ok && result.error !== 'charge_failed') await supabase.storage.from('motion-transfer').remove(paths);
      return result;
    },
    retry: false,
    onSettled: () => { void qc.invalidateQueries({ queryKey: motionJobsQuery.queryKey }); void qc.invalidateQueries({ queryKey: creditsQuery.queryKey }); },
  });
  const running = initial.data.jobs.filter(j => ['created', 'submitting', 'pending'].includes(j.state) || (j.state === 'failed' && !j.refunded));
  useQuery({ queryKey: ['motion-active', running.map(j => j.id).join(',')], enabled: running.length > 0,
    queryFn: async () => {
      for (const j of running) await status({ data: { id: j.id } });
      await qc.invalidateQueries({ queryKey: motionJobsQuery.queryKey }); await qc.invalidateQueries({ queryKey: creditsQuery.queryKey });
      return true;
    }, refetchInterval: 5000, refetchIntervalInBackground: false, retry: false });
  const refresh = useMutation({ mutationFn: async () => {
    for (const j of initial.data.jobs) await status({ data: { id: j.id } });
    await qc.invalidateQueries({ queryKey: motionJobsQuery.queryKey }); await qc.invalidateQueries({ queryKey: creditsQuery.queryKey });
  } });
  const locked = creation.isPending || Boolean(creation.data?.ok) || (creation.isError && (creation.error as Error).message !== 'upload_failed');
  const ready = !mediaError && quote && consent && photos.every(p => p.file && (photos.length === 1 || p.target.trim().length >= 3) && !/[<>]/.test(p.target));
  const validBalance = balance !== undefined && quote && balance >= quote.cost;
  const failure = creation.data && !creation.data.ok ? creation.data.error : null;
  const message = failure === 'insufficient' ? c.insufficient : failure === 'not_configured' ? c.notConfigured : failure === 'maintenance' ? c.maintenance : failure === 'invalid_media' ? c.invalidMedia : failure === 'price_changed' ? c.priceChanged : failure === 'charge_failed' ? c.chargeFailed : failure ? c.providerUnavailable : creation.isError ? ((creation.error as Error).message === 'upload_failed' ? c.uploadFailed : c.uncertain) : null;
  function selectMode(k: MotionMode) {
    setMode(k); setBackground('original'); creation.reset();
    const max = motionModes[k].people;
    setPhotos(prev => { prev.slice(max).forEach(p => { if (p.url) URL.revokeObjectURL(p.url); }); return prev.slice(0, max); });
  }
  function pickVideo(file: File | undefined) {
    creation.reset(); setDuration(0); setMediaError(false); setVideo(null);
    if (!file) return;
    if (!/\.(mp4|mov)$/i.test(file.name) || !file.size || file.size > MOTION_VIDEO_BYTES) { setMediaError(true); return; }
    setVideo({ file, url: URL.createObjectURL(file) });
  }
  function pickPhoto(i: number, file: File | undefined) {
    const valid = file && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size > 0 && file.size <= MOTION_IMAGE_BYTES;
    setPhotos(prev => prev.map((p, n) => { if (i !== n) return p; if (p.url) URL.revokeObjectURL(p.url); return { ...p, file: valid ? file : null, url: valid ? URL.createObjectURL(file) : '' }; }));
  }
  return <div className="min-w-0">
    <PageTitle title="Motion Transfer" subtitle={c.intro} action={<span className="new-tag">{en ? 'New' : 'Nouveau'}</span>} />
    {!initial.data.configured && <p role="alert" className="mb-5 rounded-xl border border-border p-4 text-sm">{c.notConfigured}</p>}
    <form onSubmit={e => { e.preventDefault(); if (ready && validBalance && !locked && initial.data.configured) creation.mutate(); }} className="grid min-w-0 gap-6">
      <fieldset disabled={locked} className="min-w-0"><legend className="mb-3 text-lg font-semibold">{c.mode}</legend>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{(Object.keys(motionModes) as MotionMode[]).map(k => {
          const m = motionModes[k]; return <label key={k} className={`relative grid cursor-pointer content-start gap-2 rounded-xl border p-4 ${mode === k ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>
            <span className="flex items-start gap-2 text-sm font-semibold"><input type="radio" aria-label={en ? m.en : m.name} name="motion-mode" value={k} checked={mode === k} onChange={() => selectMode(k)} className="mt-1 shrink-0 accent-primary" />{en ? m.en : m.name}</span>
            <span className="text-sm font-semibold text-primary">{m.rate} {en ? 'points / second' : 'points / seconde'}{m.perPerson && (en ? ' / person' : ' / personne')}</span>
            <span className="text-sm">{en ? m.detailEn : m.detail}</span><span className="text-xs text-muted-foreground">{en ? m.noteEn : m.note}</span>
            <span className="mt-1 text-xs font-medium">{m.min}–{m.max} s · {en ? `up to ${m.people} ${m.people === 1 ? 'person' : 'people'}` : `${m.people === 1 ? '1 personne' : `jusqu’à ${m.people} personnes`}`}</span>
          </label>;
        })}</div>
      </fieldset>
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
        <fieldset disabled={locked} className="grid min-w-0 gap-3 rounded-2xl border border-border bg-card p-5"><legend className="px-2 text-lg font-semibold">{c.video}</legend>
          <label className="grid min-w-0 gap-2 text-sm font-medium">{c.videoLabel}<Input type="file" accept="video/mp4,video/quicktime,.mp4,.mov" onChange={e => pickVideo(e.target.files?.[0])} /></label>
          <p className="text-xs text-muted-foreground">{c.videoHint}</p>
          {video ? <video key={video.url} src={video.url} aria-label={c.preview} controls playsInline preload="metadata" className="aspect-video w-full rounded-xl bg-secondary object-contain" onError={() => setMediaError(true)} onLoadedMetadata={e => {
            const v = e.currentTarget;
            if (!Number.isFinite(v.duration) || v.videoWidth < 64 || v.videoHeight < 64 || v.videoWidth % 2 || v.videoHeight % 2) { setMediaError(true); setDuration(0); }
            else { setMediaError(false); setDuration(v.duration); }
          }} /> : <div className="grid aspect-video place-items-center rounded-xl border border-dashed border-border bg-secondary"><Clapperboard size={36} aria-hidden="true" /></div>}
          {duration > 0 && <p className="text-sm">{c.duration} : {duration.toFixed(2)} s</p>}
          {mediaError && <p role="alert" className="text-sm text-destructive">{c.invalidMedia}</p>}
          {duration > 0 && !quote && <p role="alert" className="text-sm text-destructive">{c.durationInvalid} {current.min}–{current.max} s.</p>}
          {mode === 'animation' && <label className="grid gap-2 text-sm font-medium">{c.background}<select value={background} onChange={e => setBackground(e.target.value as MotionBackground)} className="rounded-md border border-input bg-background p-2 focus-visible:outline-2 focus-visible:outline-ring"><option value="original">{c.original}</option><option value="green">{c.green}</option><option value="transparent">{c.transparent}</option></select></label>}
        </fieldset>
        <fieldset disabled={locked} className="grid min-w-0 gap-4 rounded-2xl border border-border bg-card p-5"><legend className="px-2 text-lg font-semibold">{c.people}</legend>
          <div className="grid grid-cols-2 gap-2"><Button type="button" variant={photos.length === 1 ? 'default' : 'outline'} aria-pressed={photos.length === 1} onClick={() => setPhotos(prev => { prev.slice(1).forEach(p => { if (p.url) URL.revokeObjectURL(p.url); }); return prev.slice(0, 1); })}>{c.one}</Button><Button type="button" className="h-auto min-h-9 whitespace-normal" variant={photos.length > 1 ? 'default' : 'outline'} disabled={current.people === 1} aria-pressed={photos.length > 1} onClick={() => setPhotos(prev => prev.length > 1 ? prev : [...prev, emptyPhoto()])}>{c.multiple}</Button></div>
          <p className="text-xs text-muted-foreground">{c.photoHint} {mode === 'animation' ? c.singleAnimation : c.targetHint}</p>
          {photos.map((p, i) => <div key={i} className="grid min-w-0 gap-3 rounded-xl border border-border p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><label className="grid min-w-0 gap-2 text-sm font-medium">{c.photo} {i + 1}<Input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => pickPhoto(i, e.target.files?.[0])} /></label>{photos.length > 1 && <Button type="button" variant="ghost" size="icon" aria-label={`${c.remove} ${i + 1}`} onClick={() => setPhotos(prev => { const item = prev[i]; if (item?.url) URL.revokeObjectURL(item.url); return prev.filter((_, n) => n !== i); })}><X size={16} /></Button>}</div>
            {p.url && <img src={p.url} alt={`${c.imagePreview} ${i + 1}`} width={160} height={160} className="aspect-square h-32 w-32 rounded-lg bg-secondary object-contain" />}
            {photos.length > 1 && <label className="grid gap-2 text-sm">{c.target} {i + 1}<Input value={p.target} maxLength={160} minLength={3} required placeholder={c.targetPlaceholder} onChange={e => setPhotos(prev => prev.map((v, n) => n === i ? { ...v, target: e.target.value } : v))} /></label>}
          </div>)}
          {photos.length > 1 && photos.length < current.people && <Button type="button" variant="outline" onClick={() => setPhotos(prev => [...prev, emptyPhoto()])}><Plus size={16} />{c.add}</Button>}
        </fieldset>
      </div>
      <section aria-labelledby="motion-summary" className="grid min-w-0 gap-4 rounded-2xl border border-primary/40 bg-primary/5 p-5">
        <h2 id="motion-summary" className="text-lg font-semibold">{c.summary}</h2>
        <div className="grid gap-3 sm:grid-cols-2"><div><p className="text-sm text-muted-foreground">{c.total}</p><p className="text-3xl font-bold" aria-live="polite">{quote ? `${quote.cost} points` : '—'}</p><p className="mt-1 text-sm">{quote ? `${quote.seconds} s × ${current.rate} points${current.perPerson ? ` × ${photos.length}` : ''}` : c.noVideo}</p></div><p className="text-sm">{c.balance} : <strong>{balance ?? '…'} points</strong>{quote && balance !== undefined && balance < quote.cost && <span className="mt-2 block text-destructive">{c.insufficient} <Link to="/credits" className="underline">{c.recharge}</Link></span>}</p></div>
        <p className="text-xs text-muted-foreground">{c.round}</p><p className="text-sm">{c.estimated}</p>
        <p className="text-xs text-muted-foreground">{c.upload}</p>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={consent} disabled={locked} onChange={e => setConsent(e.target.checked)} className="mt-1 shrink-0 accent-primary" />{c.consent}</label>
        <p className="text-xs text-muted-foreground">{c.responsibility}</p>
        <Button type="submit" disabled={!ready || !validBalance || locked || !initial.data.configured} className="h-auto min-h-11 whitespace-normal">{creation.isPending ? c.busy : `${c.create}${quote ? ` · ${quote.cost} points` : ''}`}</Button>
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        {creation.data?.ok && <><p role="status" className="text-sm">{c.accepted}</p><Button type="button" variant="outline" onClick={() => creation.reset()}>{en ? 'Prepare another video' : 'Préparer une autre vidéo'}</Button></>}
      </section>
    </form>
    <section aria-labelledby="motion-history" className="mt-8 grid gap-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 id="motion-history" className="text-xl font-semibold">{c.history}</h2><Button variant="outline" size="icon" aria-label={c.refresh} disabled={refresh.isPending} onClick={() => refresh.mutate()}><RefreshCw size={16} /></Button></div>
      <p className="text-sm text-muted-foreground">{c.retention}</p>
      {refresh.isError && <p role="alert" className="text-sm text-destructive">{c.error}</p>}
      {!initial.data.jobs.length && <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">{c.empty}</p>}
      {initial.data.jobs.map(j => <MotionResult key={j.id} job={j} en={en} />)}
    </section>
  </div>;
}
function MotionResult({ job: j, en }: { job: MotionJob; en: boolean }) {
  const c = motionCopy[en ? 'en' : 'fr']; const mode = motionModes[j.mode];
  return <article className="grid gap-3 rounded-xl border border-border bg-card p-4">
    <h3 className="text-sm font-semibold">{en ? mode.en : mode.name} · {j.seconds} s · {j.people} {en ? 'person(s)' : 'personne(s)'} · {j.cost} points</h3>
    <p className="text-xs text-muted-foreground">{new Date(j.created_at).toLocaleString(en ? 'en-GB' : 'fr-FR')}</p>
    <p role="status" className="text-sm">{j.state === 'completed' ? (j.result_url ? c.completed : c.expired) : j.state === 'failed' ? `${c.failed} ${j.refunded ? c.refund : c.refundPending}` : j.state === 'uncertain' ? c.uncertain : c.pending}</p>
    {j.state === 'completed' && j.result_url && <><video src={j.result_url} aria-label={c.completed} controls playsInline preload="none" className="aspect-video w-full max-w-2xl rounded-xl bg-secondary object-contain" /><Button asChild variant="outline" className="w-fit max-w-full whitespace-normal"><a href={j.result_url} target="_blank" rel="noreferrer">{c.download}</a></Button>{j.alpha_url && <a href={j.alpha_url} target="_blank" rel="noreferrer" className="text-sm text-primary underline">{c.alpha}</a>}</>}
  </article>;
}
