import { CELL_SIZE } from '../draw/raster';

const PIXELS = CELL_SIZE * CELL_SIZE;

export function packBitmap(bitmap: Uint8Array): string {
  const bytes = new Uint8Array(PIXELS / 8);
  for (let i = 0; i < PIXELS; i++) if (bitmap[i]) bytes[i >> 3] |= 0x80 >> (i & 7);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function unpackBitmap(packed: string): Uint8Array {
  const bin = atob(packed);
  const out = new Uint8Array(PIXELS);
  for (let i = 0; i < PIXELS; i++) out[i] = (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
  return out;
}
