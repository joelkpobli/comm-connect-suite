// Voice messages (browser-safe): limits, voices and audio helpers shared with the server.
import { z } from 'zod';

/** A message is at most this long, and each one takes this much from the audio balance. */
export const VOICE_MESSAGE_SECONDS = 15;
export const VOICE_MESSAGE_MAX_CHARS = 200;
export const VOICE_SAMPLE_RATE = 16000;
/** 15 s of 16 kHz mono PCM, with a little room for the header and rounding. */
export const VOICE_MAX_WAV_BYTES = 44 + Math.ceil((VOICE_MESSAGE_SECONDS + 0.5) * VOICE_SAMPLE_RATE * 2);

export const VOICE_LANGUAGES = { fr: 'Français', en: 'English', es: 'Español', de: 'Deutsch', pt: 'Português' } as const;
export type VoiceLanguage = keyof typeof VOICE_LANGUAGES;
const language = z.enum(['fr', 'en', 'es', 'de', 'pt']);

export const voiceMessageInput = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('text'), text: z.string().trim().min(1).max(VOICE_MESSAGE_MAX_CHARS), language, voiceId: z.string().min(1).max(80) }),
  z.object({ mode: z.literal('audio'), audio: z.string().min(100).max(Math.ceil(VOICE_MAX_WAV_BYTES * 4 / 3) + 4), language, voiceId: z.string().min(1).max(80) }),
]);
export type VoiceMessageInput = z.infer<typeof voiceMessageInput>;

export type VoiceChoice = { id: string; name: string; group: 'female' | 'male' | 'mine' };
/** The two default voices exist in every language. */
export const DEFAULT_VOICES: VoiceChoice[] = [
  { id: 'default_high', name: 'Voix féminine', group: 'female' },
  { id: 'default_low', name: 'Voix masculine', group: 'male' },
];

/** Duration of a 16 kHz mono 16-bit WAV, or null when the bytes are not one. */
export function wavSeconds(bytes: Uint8Array): number | null {
  if (bytes.length < 44) return null;
  const tag = (o: number) => String.fromCharCode(...bytes.slice(o, o + 4));
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE' || tag(36) !== 'data') return null;
  if (v.getUint16(20, true) !== 1 || v.getUint16(22, true) !== 1 || v.getUint32(24, true) !== VOICE_SAMPLE_RATE || v.getUint16(34, true) !== 16) return null;
  return (bytes.length - 44) / (VOICE_SAMPLE_RATE * 2);
}

/** Float samples at VOICE_SAMPLE_RATE to a mono 16-bit WAV. */
export function encodeWav(samples: Float32Array): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2); const v = new DataView(out.buffer);
  const text = (o: number, t: string) => { for (let i = 0; i < t.length; i++) out[o + i] = t.charCodeAt(i); };
  text(0, 'RIFF'); v.setUint32(4, out.length - 8, true); text(8, 'WAVE'); text(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, VOICE_SAMPLE_RATE, true);
  v.setUint32(28, VOICE_SAMPLE_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) { const s = Math.max(-1, Math.min(1, samples[i] ?? 0)); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return out;
}

export const bytesToBase64 = (bytes: Uint8Array) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
export const base64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
