// Real background photographs from Wikimedia Commons (free licences, credits below).
// Avatars are the normalised real portraits of library-avatars.json; uploads stay in the browser only.
import salon from '@/assets/backgrounds/salon.jpg';
import villa from '@/assets/backgrounds/villa.jpg';
import piscine from '@/assets/backgrounds/piscine.jpg';
import piscine2 from '@/assets/backgrounds/piscine2.jpg';
import jardin from '@/assets/backgrounds/jardin.jpg';

export type Gender = 'f' | 'm';
export const backgrounds = [
  { id: 'salon', src: salon, credit: 'Wikimedia Commons · Modern living room · CC BY 2.0' },
  { id: 'villa', src: villa, credit: 'Wikimedia Commons · Villa Cavrois · CC BY-SA 4.0' },
  { id: 'piscine', src: piscine, credit: 'Wikimedia Commons · Villa Angelina infinity pool · CC BY-SA 4.0' },
  { id: 'piscine2', src: piscine2, credit: 'Wikimedia Commons · Villa Miragalli pool · CC BY-SA 3.0' },
  { id: 'jardin', src: jardin, credit: 'Wikimedia Commons · Bodnant Garden · CC BY-SA 4.0' },
] as const;

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export function checkImage(file: { type: string; size: number }): 'ok' | 'type' | 'size' {
  if (!IMAGE_TYPES.includes(file.type)) return 'type';
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) return 'size';
  return 'ok';
}

export const VOICE_MIN_S = 10;
export const VOICE_MAX_S = 30;
export const MAX_VOICE_BYTES = 10 * 1024 * 1024;
export function checkVoiceSample(seconds: number, bytes: number, type: string): 'ok' | 'type' | 'short' | 'long' | 'size' {
  if (!type.startsWith('audio/')) return 'type';
  if (bytes <= 0 || bytes > MAX_VOICE_BYTES) return 'size';
  if (!Number.isFinite(seconds) || seconds < VOICE_MIN_S) return 'short';
  if (seconds > VOICE_MAX_S) return 'long';
  return 'ok';
}
