import { describe, expect, it } from 'vitest';
import { coverage } from '../../src/hangul/coverage';
import { SYLLABLE_COUNT } from '../../src/hangul/jamo';
import { composeSyllable, summarize } from '../../src/font/compose';
import { LINE, TALL, piece } from './fixtures';

const PIECES = new Map(
  [
    piece('c0.0', LINE),
    piece('j0.1', TALL),
    piece('c0.5', LINE, '각'),
    piece('j0.3', TALL, '각'),
    piece('k1.0', [[[60, 220], [180, 220]]], '각'),
    piece('c2.0', LINE, '나'),
  ].map((p) => [p.key, p]),
);

describe('11,172자 조합', () => {
  it('TC#17 벌 조각이 없으면 같은 자모의 다른 벌을 빌리고, 같은 자모가 없으면 뺀다', () => {
    expect(composeSyllable('가', PIECES).kind).toBe('own');
    expect(composeSyllable('각', PIECES).kind).toBe('own');
    expect(composeSyllable('나', PIECES).kind).toBe('borrowed');
    expect(composeSyllable('낙', PIECES).kind).toBe('borrowed');
    expect(composeSyllable('다', PIECES).kind).toBe('missing');
    expect(composeSyllable('다', PIECES).loops).toEqual([]);
  });

  it('TC#54 글자 폭은 잉크 폭 + 좌우 여백 50 이고 칸 위치가 em 으로 옮겨진다', () => {
    const g = composeSyllable('가', PIECES);
    const xs = g.loops.flat().map((p) => p[0]);
    const ys = g.loops.flat().map((p) => p[1]);
    expect(Math.min(...xs)).toBeCloseTo(50, 5);
    expect(g.advance).toBeCloseTo(Math.max(...xs) - Math.min(...xs) + 100, 5);
    expect(Math.max(...ys)).toBeCloseTo(880 - (25 / 256) * 1000, -1);
    expect(Math.min(...ys)).toBeCloseTo(880 - (205 / 256) * 1000, -1);
  });
});

describe('완성도와 미리보기', () => {
  it('TC#19 빌려 채운 글자 수와 음절 분류가 조합 결과와 같다', () => {
    const s = summarize(PIECES);
    expect(s.own).toBe(2);
    expect(s.borrowed).toBe(2);
    expect(s.missing).toBe(SYLLABLE_COUNT - 4);
    expect(s.kindOf('나')).toBe('borrowed');
    expect(s.kindOf('다')).toBe('missing');
    expect(s.kindOf('A')).toBe('missing');
    expect(s.coverage).toBe(coverage(new Set(PIECES.keys())));
  });
});
