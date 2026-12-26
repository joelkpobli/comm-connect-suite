// MPEG audio frames (layer III), enough to measure and cut the speech the provider returns.
const BITRATES_1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATES_2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const RATES: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

type Frame = { start: number; end: number; seconds: number };

function frameAt(b: Uint8Array, i: number): Frame | null {
  const b1 = b[i + 1] ?? 0, b2 = b[i + 2] ?? 0;
  if (b[i] !== 0xff || (b1 & 0xe0) !== 0xe0 || ((b1 >> 1) & 3) !== 1) return null;
  const version = (b1 >> 3) & 3;
  const kbps = (version === 3 ? BITRATES_1 : BITRATES_2)[b2 >> 4];
  const rate = RATES[version]?.[(b2 >> 2) & 3];
  if (!kbps || !rate) return null;
  const samples = version === 3 ? 1152 : 576;
  const end = i + Math.floor((samples / 8) * kbps * 1000 / rate) + ((b2 >> 1) & 1);
  return end > b.length ? null : { start: i, end, seconds: samples / rate };
}

/** Sound frames only: tags and the information frames that announce a total length are left out. */
function frames(b: Uint8Array): Frame[] {
  const out: Frame[] = [];
  let i = 0;
  while (i + 4 <= b.length) {
    // ID3v2 tag: its size is stored on four 7-bit bytes.
    if (b[i] === 0x49 && b[i + 1] === 0x44 && b[i + 2] === 0x33 && i + 10 <= b.length) {
      i += 10 + (((b[i + 6] ?? 0) << 21) | ((b[i + 7] ?? 0) << 14) | ((b[i + 8] ?? 0) << 7) | (b[i + 9] ?? 0));
      continue;
    }
    const f = frameAt(b, i);
    if (!f) { i++; continue; }
    const head = String.fromCharCode(...b.subarray(f.start, Math.min(f.end, f.start + 48)));
    if (!head.includes('Info') && !head.includes('Xing')) out.push(f);
    i = f.end;
  }
  return out;
}

export const mp3Seconds = (b: Uint8Array) => frames(b).reduce((n, f) => n + f.seconds, 0);

/** The first `maxSeconds` of the speech, cut between two frames. */
export function trimMp3(b: Uint8Array, maxSeconds: number): Uint8Array {
  const kept: Uint8Array[] = [];
  let seconds = 0;
  for (const f of frames(b)) {
    if (seconds + f.seconds > maxSeconds) break;
    seconds += f.seconds;
    kept.push(b.subarray(f.start, f.end));
  }
  const out = new Uint8Array(kept.reduce((n, k) => n + k.length, 0));
  let offset = 0;
  for (const k of kept) { out.set(k, offset); offset += k.length; }
  return out;
}
