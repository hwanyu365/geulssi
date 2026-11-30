import { ASCENDER, composeAscii, composeSyllable, kindOf, UNITS_PER_EM, type ComposedGlyph, type Kind } from '../font/compose';
import { COMMON_SYLLABLES } from '../hangul/jamo';
import type { Piece } from '../jamo/split';
import { isAscii } from '../latin/ascii';

export function glyphPath(g: ComposedGlyph): { d: string; viewBox: string } | null {
  if (!g.loops.length) return null;
  const d = g.loops.map((loop) => loop.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${0 - y}`).join('') + 'Z').join('');
  return { d, viewBox: `0 ${-ASCENDER} ${g.advance} ${UNITS_PER_EM}` };
}

const isSyllable = (ch: string) => ch >= '가' && ch <= '힣';

export function composeChar(ch: string, pieces: ReadonlyMap<string, Piece>): ComposedGlyph {
  if (isSyllable(ch)) return composeSyllable(ch, pieces);
  if (isAscii(ch)) return composeAscii(ch, pieces);
  return { kind: 'missing', loops: [], advance: 0 };
}

export function glyphGrid(pieces: ReadonlyMap<string, Piece>, count = 64): { ch: string; kind: Kind }[] {
  return COMMON_SYLLABLES.slice(0, count).map((ch) => ({ ch, kind: kindOf(ch, pieces) }));
}

export function commonCounts(pieces: ReadonlyMap<string, Piece>): Record<Kind, number> {
  const out: Record<Kind, number> = { own: 0, borrowed: 0, missing: 0 };
  for (const ch of COMMON_SYLLABLES) out[kindOf(ch, pieces)]++;
  return out;
}
