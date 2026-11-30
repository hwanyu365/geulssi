import { describe, expect, it } from 'vitest';
import { COMMON_SYLLABLES } from '../../src/hangul/jamo';
import { keysOf } from '../../src/hangul/jamo';
import type { Piece } from '../../src/jamo/split';
import { commonCounts, glyphGrid, glyphPath } from '../../src/ui/glyph';

const piece = (key: string): Piece => ({ key, from: '가', bitmap: new Uint8Array(256 * 256) });

describe('견본 글자 그리기', () => {
  it('TC#116 조합 윤곽은 뒤집은 경로와 글자 폭 보기 상자가 되고, 윤곽이 없으면 경로가 없다', () => {
    const g = { kind: 'own' as const, loops: [[[50, 0], [150, 0], [150, 100]] as [number, number][]], advance: 200 };
    expect(glyphPath(g)).toEqual({ d: 'M50 0L150 0L150 -100Z', viewBox: '0 -880 200 1000' });
    expect(glyphPath({ kind: 'missing', loops: [], advance: 100 })).toBeNull();
  });
});

describe('모은 글자 격자', () => {
  it('TC#117 흔한 글자 앞 64자를 순서대로 상태와 함께 내고, 전체 상태 수의 합은 2,350 이다', () => {
    const pieces = new Map([...keysOf('가'), ...keysOf('애')].map((k) => [k, piece(k)]));
    const grid = glyphGrid(pieces);
    expect(grid.map((g) => g.ch)).toEqual(COMMON_SYLLABLES.slice(0, 64));
    expect(grid[0].kind).toBe('own');
    expect(grid.some((g) => g.kind === 'borrowed')).toBe(true);
    expect(glyphGrid(new Map()).every((g) => g.kind === 'missing')).toBe(true);
    const c = commonCounts(pieces);
    expect(c.own + c.borrowed + c.missing).toBe(2350);
    expect(c.own).toBeGreaterThanOrEqual(1);
  });
});
