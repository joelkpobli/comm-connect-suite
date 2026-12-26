import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { Download, Mic, Pause, Play, Square, Type, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { PageTitle } from './shared';
import { useDemo } from './provider';
import { audioQuery } from '@/lib/weechat/credits-query';
import { getVoiceAccess, getVoiceChoices, makeVoiceMessage } from '@/lib/weechat/voice-message.functions';
import { VOICE_TRIAL_SECONDS } from '@/lib/weechat/gifts';
import { toWav } from '@/lib/weechat/audio-capture';
import previews from '@/lib/weechat/voice-previews.json';
import { VOICE_LANGUAGES, VOICE_MESSAGE_MAX_CHARS, VOICE_MESSAGE_SECONDS, bytesToBase64, type VoiceChoice, type VoiceLanguage } from '@/lib/weechat/voice-message';

const T = {
  fr: {
    title: 'Message Vocal', subtitle: `Changez votre voix ou transformez un texte en message audio. ${VOICE_MESSAGE_SECONDS} secondes maximum.`,
    fromAudio: 'Changer ma voix', fromText: 'Texte vers voix', step1: '1. Enregistrez ou importez', step1Text: '1. Écrivez votre message', step2: '2. Choisissez la voix', step3: '3. Créez et téléchargez',
    record: 'Enregistrer', stop: 'Arrêter', import: 'Importer un fichier audio', yourRecording: 'Votre enregistrement', language: 'Langue du message', placeholder: 'Bonjour, je vous envoie ce message depuis Weechat…',
    female: 'Voix féminines', male: 'Voix masculines', mine: 'Mes voix', search: 'Rechercher une voix',
    create: 'Créer le message', changing: 'Transformer ma voix', busy: 'Création en cours…', result: 'Votre message', download: 'Télécharger (MP3)',
    cost: `Chaque message prend ${VOICE_MESSAGE_SECONDS} s de votre solde audio.`, balance: 'Solde audio', topUp: 'Recharger', listen: 'Écouter', stopListen: 'Arrêter l’extrait',
    trialOffer: `Essai gratuit : un message de ${VOICE_TRIAL_SECONDS} secondes pour écouter le rendu avant de payer.`, trialAfter: `Ensuite, les messages de ${VOICE_MESSAGE_SECONDS} s se font avec un pack Audio.`, trialUsed: 'Votre essai gratuit est utilisé. Prenez un pack Audio pour créer vos messages.', tryFree: `Essayer gratuitement (${VOICE_TRIAL_SECONDS} s)`, trialResult: `Aperçu gratuit de ${VOICE_TRIAL_SECONDS} secondes`, seePacks: 'Voir les packs Audio',
    note: 'Changer ma voix garde vos mots avec la voix choisie ; l’intonation d’origine n’est pas reproduite. Weechat ne conserve ni votre enregistrement ni le résultat.',
    consent: 'N’utilisez une voix importée que si vous en avez le droit. L’usurpation d’identité est interdite.',
    errors: { insufficient: 'Solde audio insuffisant. Rechargez un pack Audio.', too_long: `L’audio dépasse ${VOICE_MESSAGE_SECONDS} secondes.`, silent: 'Aucune parole détectée. Votre temps a été rendu.', voice_unavailable: 'Cette voix n’est plus disponible.', trial_used: 'Votre essai gratuit est déjà utilisé.', unavailable: 'Service indisponible pour le moment.', failed: 'La création a échoué. Si du temps a été pris, il a été rendu.', mic: 'Micro inaccessible. Autorisez-le dans votre navigateur ou importez un fichier.', file: 'Fichier audio illisible.' },
  },
  en: {
    title: 'Voice message', subtitle: `Change your voice or turn text into an audio message. ${VOICE_MESSAGE_SECONDS} seconds max.`,
    fromAudio: 'Change my voice', fromText: 'Text to voice', step1: '1. Record or upload', step1Text: '1. Write your message', step2: '2. Choose the voice', step3: '3. Create and download',
    record: 'Record', stop: 'Stop', import: 'Upload an audio file', yourRecording: 'Your recording', language: 'Message language', placeholder: 'Hello, I am sending you this message from Weechat…',
    female: 'Female voices', male: 'Male voices', mine: 'My voices', search: 'Search a voice',
    create: 'Create the message', changing: 'Change my voice', busy: 'Creating…', result: 'Your message', download: 'Download (MP3)',
    cost: `Each message takes ${VOICE_MESSAGE_SECONDS} s from your audio balance.`, balance: 'Audio balance', topUp: 'Top up', listen: 'Listen to', stopListen: 'Stop the sample',
    trialOffer: `Free trial: one ${VOICE_TRIAL_SECONDS}-second message to hear the result before paying.`, trialAfter: `After that, ${VOICE_MESSAGE_SECONDS}-second messages use an Audio pack.`, trialUsed: 'Your free trial has been used. Get an Audio pack to create messages.', tryFree: `Try for free (${VOICE_TRIAL_SECONDS} s)`, trialResult: `Free ${VOICE_TRIAL_SECONDS}-second preview`, seePacks: 'See Audio packs',
    note: 'Change my voice keeps your words with the chosen voice; the original intonation is not reproduced. Weechat keeps neither your recording nor the result.',
    consent: 'Only use an imported voice if you have the right to. Impersonation is forbidden.',
    errors: { insufficient: 'Not enough audio time. Top up an Audio pack.', too_long: `The audio is longer than ${VOICE_MESSAGE_SECONDS} seconds.`, silent: 'No speech detected. Your time was given back.', voice_unavailable: 'This voice is no longer available.', trial_used: 'Your free trial has already been used.', unavailable: 'Service unavailable right now.', failed: 'Creation failed. Any time taken was given back.', mic: 'Microphone unavailable. Allow it in your browser or upload a file.', file: 'Unreadable audio file.' },
  },
};
type ErrorKey = keyof typeof T.fr.errors;

export function VoiceMessagePage() {
  const { locale } = useDemo(); const c = T[locale];
  const [mode, setMode] = useState<'audio' | 'text'>('audio');
  const [text, setText] = useState('');
  const [language, setLanguage] = useState<VoiceLanguage>(locale === 'en' ? 'en' : 'fr');
  const [voiceId, setVoiceId] = useState('default_high');
  const [filter, setFilter] = useState('');
  const [sample, setSample] = useState<{ wav: Uint8Array; url: string } | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [result, setResult] = useState<{ url: string; trial: boolean } | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const qc = useQueryClient();
  const balance = useQuery(audioQuery);
  const getAccess = useServerFn(getVoiceAccess);
  const access = useQuery({ queryKey: ['voice-access'], queryFn: () => getAccess() });
  const listVoices = useServerFn(getVoiceChoices);
  const voices = useQuery({ queryKey: ['voice-choices'], queryFn: () => listVoices(), staleTime: 600_000 });
  const make = useServerFn(makeVoiceMessage);
  const creation = useMutation({
    mutationFn: async () => {
      if (mode === 'text') return make({ data: { mode: 'text', text: text.trim(), language, voiceId } });
      if (!sample) throw new Error('no_sample');
      return make({ data: { mode: 'audio', audio: bytesToBase64(sample.wav), language, voiceId } });
    },
    onSuccess: r => {
      if (!r.ok) { setError(r.error); return; }
      const bytes = Uint8Array.from(atob(r.audio), ch => ch.charCodeAt(0));
      setResult({ url: URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })), trial: r.trial });
    },
    onError: () => setError('failed'),
    onSettled: () => { void qc.invalidateQueries({ queryKey: audioQuery.queryKey }); void qc.invalidateQueries({ queryKey: ['voice-access'] }); },
  });

  useEffect(() => () => { if (sample) URL.revokeObjectURL(sample.url); }, [sample]);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);
  useEffect(() => () => player.current?.pause(), []);

  /** One sample at a time; pressing the playing one stops it. */
  function listen(id: string, url: string) {
    player.current?.pause();
    if (playing === id) { setPlaying(null); return; }
    const audio = new Audio(url);
    audio.onended = () => setPlaying(null);
    player.current = audio; setPlaying(id);
    audio.play().catch(() => setPlaying(null));
  }
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); if (recorder.current?.state === 'recording') recorder.current.stop(); }, []);

  async function use(blob: Blob) {
    setError(null); setResult(null);
    try {
      const wav = await toWav(blob, VOICE_MESSAGE_SECONDS);
      if (wav === 'too_long') { setSample(null); setError('too_long'); return; }
      setSample({ wav, url: URL.createObjectURL(new Blob([wav.slice()], { type: 'audio/wav' })) });
    } catch { setSample(null); setError('file'); }
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    if (recorder.current?.state === 'recording') recorder.current.stop();
    setRecording(false);
  }

  async function record() {
    setError(null); setResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream); const parts: Blob[] = [];
      rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); void use(new Blob(parts, { type: rec.mimeType })); };
      recorder.current = rec; rec.start(); setRecording(true); setElapsed(0);
      const started = Date.now();
      // Stops by itself just under the limit.
      timer.current = setInterval(() => { const s = (Date.now() - started) / 1000; setElapsed(Math.min(VOICE_MESSAGE_SECONDS, Math.floor(s))); if (s >= VOICE_MESSAGE_SECONDS - 0.1) stop(); }, 100);
    } catch { setError('mic'); }
  }

  const groups: [VoiceChoice['group'], string][] = [['mine', c.mine], ['female', c.female], ['male', c.male]];
  const shown = (voices.data ?? []).filter(v => v.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const label = (v: VoiceChoice) => locale === 'en' ? v.name.replace('Voix féminine', 'Female voice').replace('Voix masculine', 'Male voice').replace('Ma voix', 'My voice') : v.name;
  const ready = mode === 'text' ? text.trim().length > 0 : Boolean(sample);
  const trial = access.data?.paid === false;
  const trialUsed = trial && Boolean(access.data?.trialUsed);
  const enough = trial ? !trialUsed : balance.data === undefined || balance.data >= VOICE_MESSAGE_SECONDS;
  const minutes = balance.data === undefined ? '…' : `${Math.floor(balance.data / 60)} min ${balance.data % 60} s`;

  return <div className="mx-auto max-w-2xl space-y-6">
    <PageTitle title={c.title} subtitle={c.subtitle} />
    {trial ? <div className="flex flex-col items-start gap-3 rounded-lg border border-primary bg-card px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0 sm:flex-1"><strong>{trialUsed ? c.trialUsed : c.trialOffer}</strong>{!trialUsed && <span className="block text-muted-foreground">{c.trialAfter}</span>}</p>
      <Button asChild size="sm" variant="outline"><Link to="/credits" hash="audio">{c.seePacks}</Link></Button>
    </div> : <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
      <p>{c.balance} : <strong>{minutes}</strong><span className="block text-muted-foreground">{c.cost}</span></p>
      <Button asChild size="sm" variant="outline"><Link to="/credits" hash="audio">{c.topUp}</Link></Button>
    </div>}
    <div className="grid grid-cols-2 gap-2" role="tablist" aria-label={c.title}>
      {([['audio', c.fromAudio, Mic], ['text', c.fromText, Type]] as const).map(([k, name, Icon]) => <Button key={k} role="tab" aria-selected={mode === k} variant={mode === k ? 'default' : 'outline'} className="h-auto min-h-11 whitespace-normal" onClick={() => { setMode(k); setError(null); setResult(null); }}><Icon />{name}</Button>)}
    </div>

    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">{mode === 'audio' ? c.step1 : c.step1Text}</h2>
      {mode === 'audio' ? <div className="grid gap-4 text-center">
        <Button size="lg" className="mx-auto h-24 w-24 rounded-full" variant={recording ? 'destructive' : 'default'} aria-label={recording ? c.stop : c.record} onClick={() => { if (recording) stop(); else void record(); }}>{recording ? <Square className="size-8" /> : <Mic className="size-8" />}</Button>
        <p className="text-sm text-muted-foreground" aria-live="polite">{recording ? `${elapsed} s / ${VOICE_MESSAGE_SECONDS} s` : c.record}</p>
        <label className="mx-auto inline-flex cursor-pointer items-center gap-2 text-sm text-primary"><Upload size={16} />{c.import}<input type="file" accept="audio/*" className="sr-only" disabled={recording} onChange={e => { const f = e.target.files?.[0]; if (f) void use(f); e.target.value = ''; }} /></label>
        {sample && <div className="grid gap-1 text-left"><span className="text-sm">{c.yourRecording}</span><audio src={sample.url} controls className="w-full" /></div>}
      </div> : <div className="grid gap-2">
        <Textarea aria-label={c.step1Text} value={text} maxLength={VOICE_MESSAGE_MAX_CHARS} rows={4} placeholder={c.placeholder} onChange={e => setText(e.target.value)} />
        <span className="text-right text-xs text-muted-foreground">{text.length} / {VOICE_MESSAGE_MAX_CHARS}</span>
      </div>}
      <label className="grid gap-2 text-sm">{c.language}<select className="rounded-md border border-input bg-background p-2" value={language} onChange={e => setLanguage(e.target.value as VoiceLanguage)}>{Object.entries(VOICE_LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    </section>

    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">{c.step2}</h2>
      <Input aria-label={c.search} placeholder={c.search} value={filter} onChange={e => setFilter(e.target.value)} />
      <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
        {groups.map(([group, title]) => {
          const list = shown.filter(v => v.group === group);
          if (!list.length) return null;
          return <div key={group}><h3 className="mb-2 text-sm text-muted-foreground">{title}</h3>
            <div className="grid gap-2 sm:grid-cols-2">{list.map(v => {
              const sampleUrl = (previews as Record<string, Partial<Record<VoiceLanguage, string>>>)[v.id]?.[language];
              return <div key={v.id} className="flex min-w-0 gap-1">
                <Button variant={voiceId === v.id ? 'default' : 'outline'} aria-pressed={voiceId === v.id} className="h-auto min-h-10 min-w-0 flex-1 justify-start whitespace-normal text-left" onClick={() => setVoiceId(v.id)}>{label(v)}</Button>
                {sampleUrl && <Button type="button" variant="outline" size="icon" className="h-auto min-h-10 shrink-0" aria-label={playing === v.id ? c.stopListen : `${c.listen} ${label(v)}`} onClick={() => listen(v.id, sampleUrl)}>{playing === v.id ? <Pause /> : <Play />}</Button>}
              </div>;
            })}</div></div>;
        })}
      </div>
    </section>

    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">{c.step3}</h2>
      <Button size="lg" className="h-auto min-h-11 w-full whitespace-normal" disabled={!ready || !enough || access.data === undefined || creation.isPending || recording} onClick={() => { setError(null); setResult(null); creation.mutate(); }}>{creation.isPending ? c.busy : trial ? c.tryFree : mode === 'audio' ? c.changing : c.create}</Button>
      {!enough && !trial && <p className="text-sm text-destructive">{c.errors.insufficient}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{c.errors[error]}</p>}
      {result && <div className="grid gap-3"><span className="text-sm">{result.trial ? c.trialResult : c.result}</span><audio src={result.url} controls controlsList={result.trial ? 'nodownload' : undefined} className="w-full" />{!result.trial && <Button asChild variant="outline"><a href={result.url} download="weechat-message.mp3"><Download />{c.download}</a></Button>}</div>}
      <p className="text-xs text-muted-foreground">{c.note}</p>
      <p className="text-xs text-muted-foreground">{c.consent}</p>
    </section>
  </div>;
}
