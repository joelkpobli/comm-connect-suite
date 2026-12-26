// Browser only: turns a recording or an audio file into the 16 kHz mono WAV the server accepts.
import { VOICE_SAMPLE_RATE, encodeWav } from './voice-message';

/** Refused beyond the limit. */
export async function toWav(blob: Blob, maxSeconds: number): Promise<Uint8Array | 'too_long'> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (decoded.duration > maxSeconds + 0.4) return 'too_long';
    const off = new OfflineAudioContext(1, Math.ceil(Math.min(decoded.duration, maxSeconds) * VOICE_SAMPLE_RATE), VOICE_SAMPLE_RATE);
    const source = off.createBufferSource(); source.buffer = decoded; source.connect(off.destination); source.start();
    return encodeWav((await off.startRendering()).getChannelData(0));
  } finally { void ctx.close(); }
}
