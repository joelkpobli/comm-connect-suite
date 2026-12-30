// Parse only real top-level MP4/MOV boxes; never trust a stray 'mvhd' string inside media data.
export type Box = { size: number; header: number; type: string };
export function motionBox(bytes: Uint8Array): Box {
  if (bytes.length < 8) throw new Error('invalid_media');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = v.getUint32(0); const size = n === 1 ? (bytes.length >= 16 ? Number(v.getBigUint64(8)) : NaN) : n;
  const header = n === 1 ? 16 : 8;
  if (!Number.isSafeInteger(size) || size < header) throw new Error('invalid_media');
  return { size, header, type: String.fromCharCode(...bytes.slice(4, 8)) };
}
export function motionMovieDuration(moov: Uint8Array) {
  const outer = motionBox(moov);
  if (outer.type !== 'moov' || outer.size !== moov.length) throw new Error('invalid_media');
  for (let i = outer.header; i + 8 <= moov.length;) {
    const box = motionBox(moov.subarray(i));
    if (i + box.size > moov.length) throw new Error('invalid_media');
    if (box.type === 'mvhd') {
      const b = moov.subarray(i + box.header, i + box.size); const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
      if (b.length < 24 || (b[0] !== 0 && b[0] !== 1)) throw new Error('invalid_media');
      const scale = v.getUint32(b[0] === 1 ? 20 : 12);
      const ticks = b[0] === 1 ? Number(v.getBigUint64(24)) : v.getUint32(16);
      if (!scale || !ticks || !Number.isSafeInteger(ticks)) throw new Error('invalid_media');
      return ticks / scale;
    }
    i += box.size;
  }
  throw new Error('video_unreadable');
}
