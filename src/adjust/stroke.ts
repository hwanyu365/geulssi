import { CELL_SIZE } from '../draw/raster';
import type { Piece } from '../jamo/split';

export interface Adjust {
  strength: number;
  stroke: boolean;
}

export const MAX_DELTA = 3;
const N = CELL_SIZE;

export function strokeWidth(bitmap: Uint8Array): number {
  let area = 0;
  let edges = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (!bitmap[y * N + x]) continue;
      area++;
      if (x === 0 || !bitmap[y * N + x - 1]) edges++;
      if (x === N - 1 || !bitmap[y * N + x + 1]) edges++;
      if (y === 0 || !bitmap[(y - 1) * N + x]) edges++;
      if (y === N - 1 || !bitmap[(y + 1) * N + x]) edges++;
    }
  }
  return edges ? (2 * area) / edges : 0;
}

export const deltaFor = (width: number, target: number, strength: number) => Math.max(-MAX_DELTA, Math.min(MAX_DELTA, ((target - width) * strength) / 100));

function morph(bitmap: Uint8Array, offsets: readonly [number, number][], grow: boolean): Uint8Array {
  const out = bitmap.slice();
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if ((bitmap[y * N + x] === 1) === grow) continue;
      for (const [dx, dy] of offsets) {
        const nx = x + dx;
        const ny = y + dy;
        const other = nx >= 0 && ny >= 0 && nx < N && ny < N && bitmap[ny * N + nx] === 1;
        if (other === grow) {
          out[y * N + x] = grow ? 1 : 0;
          break;
        }
      }
    }
  }
  return out;
}

function disk(r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if ((dx || dy) && Math.hypot(dx, dy) <= r) out.push([dx, dy]);
  return out;
}

// 1비트 칸에서 경계를 양쪽으로 반 픽셀씩 옮길 수 없으므로, 홀수 픽셀은 한쪽(왼쪽·위 이웃 기준)으로만 옮긴다.
const ONE_SIDE: [number, number][] = [
  [-1, 0],
  [0, -1],
];

/** 굵기를 delta 픽셀(반올림)만큼 바꾼다. 얇게 하다 잉크가 모두 사라지면 원본을 돌려준다. */
export function adjustBitmap(bitmap: Uint8Array, delta: number): Uint8Array {
  const n = Math.round(Math.abs(delta));
  if (n === 0) return bitmap;
  const grow = delta > 0;
  let out = bitmap;
  if (n >= 2) out = morph(out, disk(Math.floor(n / 2)), grow);
  if (n % 2) out = morph(out, ONE_SIDE, grow);
  return out.some((v) => v) ? out : bitmap;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function adjustPieces(pieces: ReadonlyMap<string, Piece>, adjust: Adjust): Map<string, Piece> {
  if (!adjust.stroke || adjust.strength === 0 || pieces.size === 0) return new Map(pieces);
  const widths = new Map([...pieces].map(([k, p]) => [k, strokeWidth(p.bitmap)]));
  const target = median([...widths.values()]);
  const out = new Map<string, Piece>();
  for (const [k, p] of pieces) out.set(k, { ...p, bitmap: adjustBitmap(p.bitmap, deltaFor(widths.get(k)!, target, adjust.strength)) });
  return out;
}
