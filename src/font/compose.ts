import { CELL_SIZE } from '../draw/raster';
import { coverage } from '../hangul/coverage';
import { ALL_SYLLABLES, keysOf } from '../hangul/jamo';
import { regions, type Piece } from '../jamo/split';
import { ASCII_CHARS, asciiCount, asciiKey } from '../latin/ascii';
import { traceBitmap, type Loop } from './outline';

export const UNITS_PER_EM = 1000;
export const ASCENDER = 880;
export const DESCENDER = -120;
export const SIDE_MARGIN = 50;

const SCALE = UNITS_PER_EM / CELL_SIZE;

export type Kind = 'own' | 'borrowed' | 'missing';

export interface ComposedGlyph {
  kind: Kind;
  loops: Loop[];
  advance: number;
}

const outlineCache = new WeakMap<Piece, Loop[]>();
function outlineOf(piece: Piece): Loop[] {
  let loops = outlineCache.get(piece);
  if (!loops) {
    loops = traceBitmap(piece.bitmap);
    outlineCache.set(piece, loops);
  }
  return loops;
}

const jamoOf = (key: string) => key.split('.')[0];

function findBorrow(key: string, pieces: ReadonlyMap<string, Piece>): Piece | undefined {
  const jamo = jamoOf(key);
  for (const [k, p] of pieces) if (jamoOf(k) === jamo) return p;
  return undefined;
}

function syllableParts(ch: string) {
  const i = ch.charCodeAt(0) - 0xac00;
  return { j: Math.floor((i % 588) / 28), k: i % 28 };
}

export function kindOf(ch: string, pieces: ReadonlyMap<string, Piece>): Kind {
  const keys = keysOf(ch);
  if (!keys.length) return 'missing';
  let borrowed = false;
  for (const key of keys) {
    if (pieces.has(key)) continue;
    if (!findBorrow(key, pieces)) return 'missing';
    borrowed = true;
  }
  return borrowed ? 'borrowed' : 'own';
}

function bounds(loops: readonly Loop[]): [number, number, number, number] {
  const pts = loops.flat();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

// 빌린 조각은 원래 위치가 이 음절의 벌과 맞지 않으므로, 그 역할의 영역에 비율을 유지해 맞춘다.
function fitToRegion(loops: readonly Loop[], box: readonly number[]): Loop[] {
  if (!loops.length) return [];
  const [x0, y0, x1, y1] = bounds(loops);
  const bw = x1 - x0 || 1;
  const bh = y1 - y0 || 1;
  const BX = box[0] * CELL_SIZE;
  const BY = box[1] * CELL_SIZE;
  const BW = (box[2] - box[0]) * CELL_SIZE;
  const BH = (box[3] - box[1]) * CELL_SIZE;
  const s = Math.min(BW / bw, BH / bh);
  const ox = BX + (BW - bw * s) / 2;
  const oy = BY + (BH - bh * s) / 2;
  return loops.map((l) => l.map(([x, y]) => [ox + (x - x0) * s, oy + (y - y0) * s] as [number, number]));
}

export function composeSyllable(ch: string, pieces: ReadonlyMap<string, Piece>): ComposedGlyph {
  const kind = kindOf(ch, pieces);
  if (kind === 'missing') return { kind, loops: [], advance: 0 };
  const { j, k } = syllableParts(ch);
  const R = regions(j, k > 0);
  const roleBoxes = [R.cho, R.jung, R.jong];
  const cellLoops: Loop[] = [];
  keysOf(ch).forEach((key, idx) => {
    const own = pieces.get(key);
    if (own) cellLoops.push(...outlineOf(own));
    else cellLoops.push(...fitToRegion(outlineOf(findBorrow(key, pieces)!), roleBoxes[idx]!));
  });
  return placeInEm(kind, cellLoops);
}

const composeAsciiKind = (ch: string, pieces: ReadonlyMap<string, Piece>): Kind => (pieces.has(asciiKey(ch)) ? 'own' : 'missing');

export function composeAscii(ch: string, pieces: ReadonlyMap<string, Piece>): ComposedGlyph {
  const own = pieces.get(asciiKey(ch));
  return own ? placeInEm('own', outlineOf(own)) : { kind: 'missing', loops: [], advance: 0 };
}

function placeInEm(kind: Kind, cellLoops: readonly Loop[]): ComposedGlyph {
  const em = cellLoops.map((l) => l.map(([x, y]) => [x * SCALE, ASCENDER - y * SCALE] as [number, number]));
  if (!em.length) return { kind, loops: [], advance: 2 * SIDE_MARGIN };
  const [minX, , maxX] = bounds(em);
  const shift = SIDE_MARGIN - minX;
  return {
    kind,
    loops: em.map((l) => l.map(([x, y]) => [x + shift, y] as [number, number])),
    advance: maxX - minX + 2 * SIDE_MARGIN,
  };
}

export interface Summary {
  own: number;
  borrowed: number;
  missing: number;
  ascii: number;
  coverage: number;
  kindOf: (ch: string) => Kind;
}

export function summarize(pieces: ReadonlyMap<string, Piece>): Summary {
  const kinds = new Map<string, Kind>();
  const count = { own: 0, borrowed: 0, missing: 0 };
  for (const ch of ALL_SYLLABLES) {
    const kd = kindOf(ch, pieces);
    kinds.set(ch, kd);
    count[kd]++;
  }
  for (const ch of ASCII_CHARS) kinds.set(ch, composeAsciiKind(ch, pieces));
  return { ...count, ascii: asciiCount(pieces.keys()), coverage: coverage(new Set(pieces.keys())), kindOf: (ch) => kinds.get(ch) ?? 'missing' };
}
