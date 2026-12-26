import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Image as ImageIcon, Mic, Square, Type, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useDemo } from './provider';
import { checkImage } from '@/lib/weechat/persona-catalog';
import { TALKING_PHOTO_MAX_CHARS, TALKING_PHOTO_MAX_IMAGE_BYTES, billedSeconds, estimateSpeechSeconds, talkingPhotoCopy } from '@/lib/weechat/talking-photo';
import { toWav } from '@/lib/weechat/audio-capture';
import { bytesToBase64, wavSeconds } from '@/lib/weechat/voice-message';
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
  const [mode, setMode] = useState<'text' | 'audio'>('text');
  const [own, setOwn] = useState<{ wav: Uint8Array; url: string; seconds: number } | null>(null);
  const [recording, setRecording] = useState(false);
  const [audioError, setAudioError] = useState<'audioTooLong' | 'audioBad' | 'mic' | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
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
  // With a recording the price is exact; with a text it is a ceiling, and the real voice is charged.
  const seconds = mode === 'audio' ? (own ? billedSeconds(own.seconds) : 0) : script.trim() ? estimateSpeechSeconds(script) : 0;
  const cost = seconds ? aiTaskCost('talking_photo', seconds) : 0;
  const ready = mode === 'audio' ? Boolean(own) : Boolean(script.trim());
  const balance = points.data?.totals.balance;
  const failure = creation.data && !creation.data.ok ? creation.data.error : null;
  const reason = status.data?.state === 'failed' && 'reason' in status.data && typeof status.data.reason === 'string' ? status.data.reason : '';
  const rejected = /audit|illegal|moderation/i.test(reason);
  const noFace = /ImageCheck|ImageObjects/i.test(reason);
  const message = failure === 'insufficient' ? c.insufficient : failure === 'too_long' ? c.tooLong : failure === 'audio_invalid' ? c.audioBad : failure === 'content_rejected' ? c.rejected : failure === 'provider_not_configured' || failure === 'maintenance' ? c.unavailable : failure ? c.failure : creation.isError || status.isError ? c.uncertain : status.data?.state === 'failed' ? ('refunded' in status.data && status.data.refunded ? (rejected ? c.rejected : noFace ? c.noFace : c.refunded) : c.uncertain) : null;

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

  useEffect(() => () => { if (own) URL.revokeObjectURL(own.url); }, [own]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (recorder.current?.state === 'recording') recorder.current.stop(); }, []);

  async function loadVoice(blob: Blob) {
    setAudioError(null); setOwn(null);
    try {
      const wav = await toWav(blob, TALKING_PHOTO_MAX_SECONDS);
      if (wav === 'too_long') { setAudioError('audioTooLong'); return; }
      const length = wavSeconds(wav);
      if (!length) { setAudioError('audioBad'); return; }
      setOwn({ wav, seconds: length, url: URL.createObjectURL(new Blob([wav.slice()], { type: 'audio/wav' })) });
    } catch { setAudioError('audioBad'); }
  }

  function stop() {
    if (timer.current) clearTimeout(timer.current);
    if (recorder.current?.state === 'recording') recorder.current.stop();
    setRecording(false);
  }

  async function record() {
    setAudioError(null); setOwn(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream); const parts: Blob[] = [];
      rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); void loadVoice(new Blob(parts, { type: rec.mimeType })); };
      recorder.current = rec; rec.start(); setRecording(true);
      // Stops by itself at the limit.
      timer.current = setTimeout(stop, TALKING_PHOTO_MAX_SECONDS * 1000 - 100);
    } catch { setAudioError('mic'); }
  }

  function submit() {
    if (!photo || !consent) return;
    if (mode === 'text') creation.mutate({ data: { mode, image: photo, script: script.trim(), language, voice, consent: true } });
    else if (own) creation.mutate({ data: { mode, image: photo, audio: bytesToBase64(own.wav), consent: true } });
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
        <div className="grid grid-cols-2 gap-2" role="group" aria-label={c.source}>
          {([['text', c.fromText, Type], ['audio', c.fromAudio, Mic]] as const).map(([k, name, Icon]) => <Button key={k} type="button" variant={mode === k ? 'default' : 'outline'} aria-pressed={mode === k} disabled={running || recording} className="h-auto min-h-11 whitespace-normal" onClick={() => setMode(k)}><Icon />{name}</Button>)}
        </div>
        {mode === 'text' ? <>
          <label className="grid gap-2 text-sm font-medium">{c.script}<Textarea value={script} disabled={running} maxLength={TALKING_PHOTO_MAX_CHARS} onChange={e => setScript(e.target.value)} placeholder={c.placeholder} rows={4} /></label>
          <p className="-mt-2 text-right text-xs text-muted-foreground">{script.length} / {TALKING_PHOTO_MAX_CHARS}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2 text-sm">{c.language}<select className="rounded-md border border-input bg-background p-2" value={language} disabled={running} onChange={e => setLanguage(e.target.value === 'en' ? 'en' : 'fr')}><option value="fr">Français</option><option value="en">English</option></select></label>
            <label className="grid gap-2 text-sm">{c.voice}<select className="rounded-md border border-input bg-background p-2" value={voice} disabled={running} onChange={e => setVoice(e.target.value === 'male' ? 'male' : 'female')}><option value="female">{c.female}</option><option value="male">{c.male}</option></select></label>
          </div>
        </> : <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">{c.audioHint}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant={recording ? 'destructive' : 'outline'} disabled={running} onClick={() => { if (recording) stop(); else void record(); }}>{recording ? <Square /> : <Mic />}{recording ? c.stop : c.record}</Button>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-primary"><Upload size={16} />{c.importAudio}<input type="file" accept="audio/*" className="sr-only" disabled={running || recording} onChange={e => { const f = e.target.files?.[0]; if (f) void loadVoice(f); e.target.value = ''; }} /></label>
          </div>
          {audioError && <p role="alert" className="text-sm text-destructive">{c[audioError]}</p>}
          {own && <div className="grid gap-1"><span className="text-sm">{c.yourVoice} · {c.length} : {billedSeconds(own.seconds)} s</span><audio src={own.url} controls className="w-full" /></div>}
        </div>}
        <p className="text-xs text-muted-foreground">{c.tip}</p>
        <p className="text-xs text-muted-foreground">{c.privacy}</p>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} disabled={running} onChange={e => setConsent(e.target.checked)} className="mt-1 shrink-0" />{c.consent}</label>
        <p className="rounded-xl border border-border bg-secondary p-3 text-sm">{AI_TASK_PRICES.talkingPhotoPerSecond} {locale === 'fr' ? 'points par seconde' : 'points per second'} · 720p<br />{c.balance} : {balance ?? '…'} points{mode === 'text' && cost > 0 && <span className="mt-1 block text-muted-foreground">{c.upTo} {cost} points. {c.realLength}</span>}</p>
        <Button className="h-auto min-h-9 whitespace-normal text-center" disabled={running || recording || creation.isError || !photo || !ready || !consent || balance === undefined || balance < cost} onClick={submit}>{running ? c.busy : !cost ? c.create : mode === 'text' ? `${c.create} · ${c.upTo.toLowerCase()} ${cost} points` : `${c.create} · ${cost} points`}</Button>
        {running && <p role="status" className="text-sm text-muted-foreground">{c.busy}</p>}
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        {status.data?.state === 'completed' && 'resultUrls' in status.data && status.data.resultUrls?.map(url => <div key={url} className="grid gap-2"><video src={url} controls playsInline preload="none" className="mx-auto block max-h-[32rem] w-auto max-w-full rounded-xl bg-secondary" /><Button asChild variant="outline"><a href={url} target="_blank" rel="noreferrer">{c.download}</a></Button></div>)}
      </div>
    </div>
  </section>;
}