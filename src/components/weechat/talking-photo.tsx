import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useDemo } from './provider';
import { checkImage } from '@/lib/weechat/persona-catalog';
import { TALKING_PHOTO_MAX_IMAGE_BYTES, talkingPhotoCopy } from '@/lib/weechat/talking-photo';
import { AI_TASK_PRICES, aiTaskCost, TALKING_PHOTO_MAX_SECONDS } from '@/lib/weechat/ai-pricing';
import { startTalkingPhotoTask, getAiTaskStatus } from '@/lib/weechat/ai-tasks.functions';
import { creditsQuery } from '@/lib/weechat/credits-query';
import sample from '@/assets/demos/weechat-photo-parlante.mp4.asset.json';
import avatars from '@/lib/weechat/library-avatars.json';

export function TalkingPhoto() {
  const { locale } = useDemo();
  const c = talkingPhotoCopy[locale];
  const [photo, setPhoto] = useState<string | null>(null);
  const [script, setScript] = useState('');
  const [seconds, setSeconds] = useState(5);
  const [language, setLanguage] = useState<'fr' | 'en'>('fr');
  const [voice, setVoice] = useState<'female' | 'male'>('female');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState(false);
  const selection = useRef(0);
  const qc = useQueryClient();
  const points = useQuery(creditsQuery);
  const start = useServerFn(startTalkingPhotoTask), getStatus = useServerFn(getAiTaskStatus);
  const creation = useMutation({ mutationFn: (input: Parameters<typeof start>[0]) => start(input), onSettled: () => { void qc.invalidateQueries({ queryKey: creditsQuery.queryKey }); } });
  const ticket = creation.data?.ok ? creation.data.providerJobId : '';
  const status = useQuery({
    queryKey: ['talking-photo-status', ticket],
    queryFn: async () => {
      const result = await getStatus({ data: { kind: 'talking_photo', providerJobId: ticket } });
      if (result.state === 'failed') void qc.invalidateQueries({ queryKey: creditsQuery.queryKey });
      return result;
    },
    enabled: Boolean(ticket),
    refetchInterval: query => query.state.data?.state === 'completed' || query.state.data?.state === 'failed' ? false : 5000,
  });
  const running = creation.isPending || Boolean(ticket && status.data?.state !== 'completed' && status.data?.state !== 'failed');
  const cost = aiTaskCost('talking_photo', seconds);
  const balance = points.data?.totals.balance;
  const failure = creation.data && !creation.data.ok ? creation.data.error : null;
  const rejected = status.data?.state === 'failed' && 'reason' in status.data && typeof status.data.reason === 'string' && /audit|illegal|moderation/i.test(status.data.reason);
  const message = failure === 'insufficient' ? c.insufficient : failure === 'content_rejected' ? c.rejected : failure === 'provider_not_configured' || failure === 'maintenance' ? c.unavailable : failure ? c.failure : creation.isError || status.isError ? c.uncertain : status.data?.state === 'failed' ? ('refunded' in status.data && status.data.refunded ? (rejected ? c.rejected : c.refunded) : c.uncertain) : null;

  function pick(file: File | undefined) {
    const id = ++selection.current;
    setPhoto(null); setError(false);
    if (!file) return;
    if (checkImage(file) !== 'ok' || file.size > TALKING_PHOTO_MAX_IMAGE_BYTES) { setError(true); return; }
    const reader = new FileReader();
    reader.onload = () => { if (selection.current === id && typeof reader.result === 'string') setPhoto(reader.result); };
    reader.onerror = () => { if (selection.current === id) setError(true); };
    reader.readAsDataURL(file);
  }

  return <section aria-labelledby="talking-photo-title" className="mt-6 grid gap-5 rounded-2xl border border-border p-5">
    <div><h2 id="talking-photo-title" className="text-xl font-semibold">{c.title}</h2><p className="mt-2 text-sm text-muted-foreground">{c.intro}</p></div>
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="grid content-start gap-3">
        <video src={sample.url} poster={avatars[0]?.url} aria-label={c.sample} controls playsInline preload="none" className="aspect-video w-full rounded-xl bg-secondary" />
        <p className="text-xs text-muted-foreground">{c.sampleNote}</p>
      </div>
      <div className="grid content-start gap-4">
        <label className="grid gap-2 text-sm font-medium">{c.photo}
          <Input type="file" accept="image/jpeg,image/png,image/webp" disabled={running} onChange={e => pick(e.target.files?.[0])} />
        </label>
        {photo ? (
          <div className="mx-auto w-fit max-w-full overflow-hidden rounded-xl border border-border bg-secondary">
            <img src={photo} alt={c.preview} className="block h-auto max-h-[28rem] w-auto max-w-full" />
          </div>
        ) : (
          <div className="grid aspect-video max-h-56 place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-secondary">
            <ImageIcon aria-hidden="true" className="text-muted-foreground" />
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{c.error}</p>}
        <label className="grid gap-2 text-sm font-medium">{c.script}<Textarea value={script} disabled={running} maxLength={2000} onChange={e => setScript(e.target.value)} placeholder={c.placeholder} rows={4} /></label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-2 text-sm">{c.duration}<Input type="number" min={1} max={TALKING_PHOTO_MAX_SECONDS} value={seconds} disabled={running} onChange={e => setSeconds(Math.min(TALKING_PHOTO_MAX_SECONDS, Math.max(1, Math.round(Number(e.target.value) || 1))))} /></label>
          <label className="grid gap-2 text-sm">{c.language}<select className="rounded-md border border-input bg-background p-2" value={language} disabled={running} onChange={e => setLanguage(e.target.value === 'en' ? 'en' : 'fr')}><option value="fr">Français</option><option value="en">English</option></select></label>
          <label className="grid gap-2 text-sm">{c.voice}<select className="rounded-md border border-input bg-background p-2" value={voice} disabled={running} onChange={e => setVoice(e.target.value === 'male' ? 'male' : 'female')}><option value="female">{c.female}</option><option value="male">{c.male}</option></select></label>
        </div>
        <p className="text-xs text-muted-foreground">{c.tip}</p>
        <p className="text-xs text-muted-foreground">{c.privacy}</p>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} disabled={running} onChange={e => setConsent(e.target.checked)} className="mt-1 shrink-0" />{c.consent}</label>
        <p className="rounded-xl border border-border bg-secondary p-3 text-sm">{AI_TASK_PRICES.talkingPhotoPerSecond} {locale === 'fr' ? 'points par seconde' : 'points per second'} · 720p<br />{c.balance} : {balance ?? '…'} points</p>
        <Button className="h-auto min-h-9 whitespace-normal text-center" disabled={running || creation.isError || !photo || !script.trim() || !consent || balance === undefined || balance < cost} onClick={() => { if (photo && consent) creation.mutate({ data: { image: photo, script: script.trim(), seconds, language, voice, consent: true } }); }}>{running ? c.busy : `${c.create} · ${cost} points`}</Button>
        {running && <p role="status" className="text-sm text-muted-foreground">{c.busy}</p>}
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        {status.data?.state === 'completed' && 'resultUrls' in status.data && status.data.resultUrls?.map(url => <div key={url} className="grid gap-2"><video src={url} controls playsInline preload="none" className="mx-auto block max-h-[32rem] w-auto max-w-full rounded-xl bg-secondary" /><Button asChild variant="outline"><a href={url} target="_blank" rel="noreferrer">{c.download}</a></Button></div>)}
      </div>
    </div>
  </section>;
}