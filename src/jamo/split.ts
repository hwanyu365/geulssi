import type { Cell, Stroke } from '../draw/cells';
import { CELL_SIZE, rasterize } from '../draw/raster';
import { keysOf } from '../hangul/jamo';
import { asciiKey, isAscii } from '../latin/ascii';
import { components } from '../paper/image';

export type Role = 'cho' | 'jung' | 'jong';
type Box = [number, number, number, number];

export interface Review {
  syllable: string;
  strokes: Stroke[];
  roles: Role[];
  needsCheck: boolean;
  discarded: boolean;
  /** 사진 글씨: strokes[i] 는 masks[i] 덩어리의 경계 상자 두 점이다. */
  masks?: Uint8Array[];
}

export interface Piece {
  key: string;
  from: string;
  bitmap: Uint8Array;
}

const VERTICAL = new Set([0, 1, 2, 3, 4, 5, 6, 7, 20]);
const HORIZONTAL = new Set([8, 12, 13, 17, 18]);

function parts(syllable: string) {
  const i = syllable.charCodeAt(0) - 0xac00;
  return { j: Math.floor((i % 588) / 28), k: i % 28 };
}

export function regions(j: number, hasJong: boolean): { cho: Box; jung: Box; jong?: Box; jungAlt?: Box } {
  if (VERTICAL.has(j)) {
    return hasJong
      ? { cho: [0, 0, 0.58, 0.58], jung: [0.58, 0, 1, 0.62], jong: [0, 0.58, 1, 1] }
      : { cho: [0, 0, 0.58, 1], jung: [0.58, 0, 1, 1] };
  }
  if (HORIZONTAL.has(j)) {
    return hasJong
      ? { cho: [0, 0, 1, 0.38], jung: [0, 0.38, 1, 0.64], jong: [0, 0.64, 1, 1] }
      : { cho: [0, 0, 1, 0.52], jung: [0, 0.52, 1, 1] };
  }
  return hasJong
    ? { cho: [0, 0, 0.62, 0.36], jung: [0, 0.36, 1, 0.66], jong: [0, 0.66, 1, 1], jungAlt: [0.62, 0, 1, 0.66] }
    : { cho: [0, 0, 0.62, 0.52], jung: [0, 0.52, 1, 1], jungAlt: [0.62, 0, 1, 0.52] };
}

function bounds(points: readonly [number, number][]): Box {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export function autoRoles(syllable: string, strokes: readonly Stroke[]): Role[] {
  if (isAscii(syllable)) return strokes.map(() => 'cho');
  const { j, k } = parts(syllable);
  const R = regions(j, k > 0);
  const [X0, Y0, X1, Y1] = bounds(strokes.flat());
  const W = X1 - X0 || 1;
  const H = Y1 - Y0 || 1;
  return strokes.map((stroke) => {
    const [x0, y0, x1, y1] = bounds(stroke);
    const u = ((x0 + x1) / 2 - X0) / W;
    const v = ((y0 + y1) / 2 - Y0) / H;
    const inside = (r?: Box) => !!r && u >= r[0] && u <= r[2] && v >= r[1] && v <= r[3];
    if (inside(R.jungAlt)) return 'jung';
    if (inside(R.cho)) return 'cho';
    if (inside(R.jung)) return 'jung';
    if (inside(R.jong)) return 'jong';
    return 'jung';
  });
}

function neededRoles(syllable: string): Role[] {
  if (isAscii(syllable)) return ['cho'];
  return parts(syllable).k ? ['cho', 'jung', 'jong'] : ['cho', 'jung'];
}

export function isValid(syllable: string, roles: readonly Role[]): boolean {
  const needed = neededRoles(syllable);
  return needed.every((r) => roles.includes(r)) && roles.every((r) => needed.includes(r));
}

export function reviewCell(cell: Cell): Review | null {
  if (cell.bitmap) {
    const drawn = rasterize(cell.strokes);
    return reviewBitmap(cell.syllable, cell.bitmap.map((v, i) => v | drawn[i]));
  }
  if (!cell.strokes.length) return null;
  const roles = autoRoles(cell.syllable, cell.strokes);
  return { syllable: cell.syllable, strokes: cell.strokes, roles, needsCheck: !isValid(cell.syllable, roles), discarded: false };
}

export function setRole(review: Review, index: number, role: Role): Review {
  const roles = review.roles.map((r, i) => (i === index ? role : r));
  return { ...review, roles, needsCheck: !isValid(review.syllable, roles) };
}

export const discard = (review: Review): Review => ({ ...review, discarded: true });

export function piecesOf(review: Review): Piece[] {
  if (review.discarded || review.needsCheck) return [];
  const keys = isAscii(review.syllable) ? [asciiKey(review.syllable)] : keysOf(review.syllable);
  return neededRoles(review.syllable).map((role, i) => ({
    key: keys[i],
    from: review.syllable,
    bitmap: review.masks ? mergeMasks(review.masks.filter((_, s) => review.roles[s] === role)) : rasterize(review.strokes.filter((_, s) => review.roles[s] === role)),
  }));
}

function mergeMasks(masks: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(CELL_SIZE * CELL_SIZE);
  for (const m of masks) for (let i = 0; i < out.length; i++) out[i] |= m[i];
  return out;
}

export function reviewBitmap(syllable: string, bitmap: Uint8Array): Review | null {
  const blobs = components(bitmap, CELL_SIZE, CELL_SIZE).sort((a, b) => a.box[0] - b.box[0] || a.box[1] - b.box[1]);
  if (!blobs.length) return null;
  const strokes: Stroke[] = blobs.map(({ box: [x0, y0, x1, y1] }) => [
    [x0, y0],
    [x1, y1],
  ]);
  const masks = blobs.map((b) => {
    const m = new Uint8Array(CELL_SIZE * CELL_SIZE);
    for (const p of b.pixels) m[p] = 1;
    return m;
  });
  const roles = autoRoles(syllable, strokes);
  return { syllable, strokes, roles, needsCheck: !isValid(syllable, roles), discarded: false, masks };
}

export const reviewOrder = (reviews: readonly Review[]): Review[] =>
  [...reviews].sort((a, b) => Number(b.needsCheck && !b.discarded) - Number(a.needsCheck && !a.discarded));

export const canProceed = (reviews: readonly Review[]) => !reviews.some((r) => r.needsCheck && !r.discarded);

export function collectPieces(reviews: readonly Review[]): Map<string, Piece> {
  const out = new Map<string, Piece>();
  for (const r of reviews) for (const p of piecesOf(r)) if (!out.has(p.key)) out.set(p.key, p);
  return out;
}

export const collectKeys = (reviews: readonly Review[]) => new Set(collectPieces(reviews).keys());
