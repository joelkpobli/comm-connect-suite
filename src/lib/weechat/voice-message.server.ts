// Voice messages (server only): the audio balance is debited first and given back if the provider fails.
// An account that never paid gets one short trial message instead, claimed in voice_trials and released on failure.
// The recording and the result are never stored.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { VOICE_TRIAL_SECONDS } from './gifts';
import { trimMp3 } from './mp3';
import { deepgramTranscribe } from './real-providers.server';
import { DEFAULT_VOICES, VOICE_MAX_WAV_BYTES, VOICE_MESSAGE_MAX_CHARS, VOICE_MESSAGE_SECONDS, base64ToBytes, wavSeconds, type VoiceChoice, type VoiceMessageInput } from './voice-message';

type Admin = SupabaseClient<Database>;
export type VoiceMessageResult =
  | { ok: true; audio: string; balance: number; trial: boolean }
  | { ok: false; error: 'insufficient' | 'trial_used' | 'too_long' | 'silent' | 'voice_unavailable' | 'unavailable' | 'failed' };

/** A trial is cut to VOICE_TRIAL_SECONDS: no need to have the provider speak much more than that. */
const TRIAL_MAX_CHARS = 120;

/** Paying account: audio time bought, or granted by support. The former free minute does not count. */
export async function voiceAccess(admin: Admin, userId: string): Promise<{ paid: boolean; trialUsed: boolean }> {
  const added = await admin.from('audio_time_transactions').select('reference').eq('user_id', userId).in('kind', ['purchase', 'adjustment']).gt('seconds', 0);
  const trial = await admin.from('voice_trials').select('user_id').eq('user_id', userId).maybeSingle();
  if (added.error || trial.error) throw new Error('Voice access unavailable');
  return { paid: added.data.some(r => !String(r.reference).startsWith('audio-trial:')), trialUsed: Boolean(trial.data) };
}

const TTS = 'wss://stream.palabra.ai/tts-api/v1/text-to-speech/stream';
const VOICES = 'https://api.palabra.ai/saas/voice';

/** Speaks a text with one voice and returns the MP3 bytes. */
export function palabraSpeak(key: string, text: string, language: string, voiceId: string, Socket: typeof WebSocket = WebSocket, timeoutMs = 25000): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const ws = new Socket(`${TTS}?token=${encodeURIComponent(key)}`);
    const chunks: Uint8Array[] = []; let done = false;
    const finish = (error?: string) => {
      if (done) return; done = true; clearTimeout(timer);
      try { ws.close(); } catch { /* already closed */ }
      const size = chunks.reduce((n, c) => n + c.length, 0);
      if (error || !size) { reject(new Error(error ?? 'tts_empty')); return; }
      const out = new Uint8Array(size); let offset = 0;
      for (const c of chunks) { out.set(c, offset); offset += c.length; }
      resolve(out);
    };
    const timer = setTimeout(() => finish('tts_timeout'), timeoutMs);
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'init', language, model: 'auto', voice_options: { voice_id: voiceId }, output: { format: 'mp3', sample_rate: 24000 } }));
      ws.send(JSON.stringify({ type: 'text', text, is_eos: true }));
    };
    ws.onmessage = (event: MessageEvent) => {
      let m: { type?: string; message_type?: string; data?: { audio?: unknown; last_chunk?: unknown } };
      try { m = JSON.parse(String(event.data)); } catch { return; }
      const kind = m.type ?? m.message_type;
      if (kind === 'error') { finish('tts_rejected'); return; }
      if (kind !== 'audio_chunk') return;
      if (typeof m.data?.audio === 'string' && m.data.audio) chunks.push(base64ToBytes(m.data.audio));
      if (m.data?.last_chunk === true) finish();
    };
    ws.onerror = () => finish('tts_unreachable');
    ws.onclose = () => finish('tts_closed');
  });
}

/** Default voices, the provider's catalogue and the caller's own imported voices. */
export async function listVoices(admin: Admin, userId: string, key: string | undefined, f: typeof fetch = fetch): Promise<VoiceChoice[]> {
  const voices: VoiceChoice[] = [...DEFAULT_VOICES];
  const own = await admin.from('user_voices').select('voice_id').eq('user_id', userId).eq('status', 'ready');
  (own.data ?? []).forEach((v, i) => voices.push({ id: v.voice_id, name: `Ma voix ${i + 1}`, group: 'mine' }));
  if (!key) return voices;
  try {
    const r = await f(`${VOICES}/builtin`, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
    const j = (await r.json()) as { data?: { items?: { voice_id?: unknown; name?: unknown; labels?: { gender?: unknown } }[] } };
    for (const v of j.data?.items ?? []) {
      if (typeof v.voice_id !== 'string' || typeof v.name !== 'string') continue;
      const female = v.labels?.gender === 'Female';
      const name = v.name.replace(/\s+(Female|Male)(\s+\d+)?$/, (_m, _g, n: string | undefined) => n ?? '');
      voices.push({ id: v.voice_id, name, group: female ? 'female' : 'male' });
    }
  } catch (e) { console.error('voice list', e instanceof Error ? e.message : e); }
  return voices;
}

export type VoiceDeps = {
  admin: Admin;
  userId: string;
  requestId: string;
  keys: { palabra: string | undefined; deepgram: string | undefined };
  speak?: typeof palabraSpeak;
  transcribe?: typeof deepgramTranscribe;
  voices?: typeof listVoices;
};

export async function createVoiceMessage(input: VoiceMessageInput, deps: VoiceDeps): Promise<VoiceMessageResult> {
  const { admin, userId, requestId, keys, speak = palabraSpeak, transcribe = deepgramTranscribe, voices = listVoices } = deps;
  if (!keys.palabra || (input.mode === 'audio' && !keys.deepgram)) return { ok: false, error: 'unavailable' };
  let sample: Uint8Array | null = null;
  if (input.mode === 'audio') {
    sample = base64ToBytes(input.audio);
    const seconds = sample.length <= VOICE_MAX_WAV_BYTES ? wavSeconds(sample) : null;
    if (seconds === null || seconds <= 0 || seconds > VOICE_MESSAGE_SECONDS + 0.5) return { ok: false, error: 'too_long' };
  }
  // Only a default voice, a catalogue voice or one of the caller's own may be used.
  if (!(await voices(admin, userId, keys.palabra)).some(v => v.id === input.voiceId)) return { ok: false, error: 'voice_unavailable' };

  const trial = !(await voiceAccess(admin, userId)).paid;
  if (trial) {
    // The primary key makes the claim atomic: two requests at once cannot both get the free message.
    const claim = await admin.from('voice_trials').insert({ user_id: userId });
    if (claim.error) return { ok: false, error: claim.error.code === '23505' ? 'trial_used' : 'failed' };
  } else {
    await admin.rpc('expire_balances', { p_user_id: userId });
    const debit = await admin.rpc('post_audio_operation', { p_user_id: userId, p_seconds: -VOICE_MESSAGE_SECONDS, p_kind: 'usage', p_reason: 'Message vocal', p_reference: `voice-message:${userId}:${requestId}` });
    if (debit.error) return { ok: false, error: /insufficient/i.test(debit.error.message) ? 'insufficient' : 'failed' };
  }
  /** Nothing was delivered: the time, or the trial, is given back. */
  const refund = async () => {
    if (trial) {
      const r = await admin.from('voice_trials').delete().eq('user_id', userId);
      if (r.error) console.error('voice trial release failed', r.error.message);
      return;
    }
    const r = await admin.rpc('post_audio_operation', { p_user_id: userId, p_seconds: VOICE_MESSAGE_SECONDS, p_kind: 'refund', p_reason: 'Message vocal non créé : temps rendu', p_reference: `voice-message-refund:${userId}:${requestId}` });
    if (r.error) console.error('voice refund failed', r.error.message);
  };
  try {
    let text = input.mode === 'text' ? input.text : '';
    if (sample) {
      text = (await transcribe(sample, 'audio/wav', input.language, keys.deepgram)).trim();
      if (!text) { await refund(); return { ok: false, error: 'silent' }; }
      // 15 s of fast speech stays well under this; the cap only guards the provider cost.
      text = text.slice(0, VOICE_MESSAGE_MAX_CHARS * 2);
    }
    let mp3 = await speak(keys.palabra, trial ? text.slice(0, TRIAL_MAX_CHARS) : text, input.language, input.voiceId);
    if (trial) {
      mp3 = trimMp3(mp3, VOICE_TRIAL_SECONDS);
      if (!mp3.length) throw new Error('trial_empty');
    }
    let s = ''; for (let i = 0; i < mp3.length; i += 0x8000) s += String.fromCharCode(...mp3.subarray(i, i + 0x8000));
    const total = await admin.from('audio_time_transactions').select('seconds').eq('user_id', userId);
    const balance = (total.data ?? []).reduce((n, r) => n + Number(r.seconds), 0);
    return { ok: true, audio: btoa(s), balance, trial };
  } catch (e) {
    console.error('voice message', e instanceof Error ? e.message : e);
    await refund();
    return { ok: false, error: 'failed' };
  }
}
