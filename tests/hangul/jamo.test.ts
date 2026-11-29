import { describe, expect, it } from 'vitest';
import { ALL_KEYS, COMMON_SYLLABLES, keysOf } from '../../src/hangul/jamo';
import { coverage } from '../../src/hangul/coverage';

describe('글씨 조각 키', () => {
  it('TC#12 대표 음절의 벌 판정과 키 개수', () => {
    expect(keysOf('가')).toEqual(['c0.0', 'j0.1']);
    expect(keysOf('내')).toEqual(['c2.0', 'j1.0']);
    expect(keysOf('고')).toEqual(['c0.1', 'j8.1']);
    expect(keysOf('구')).toEqual(['c0.2', 'j13.1']);
    expect(keysOf('과')).toEqual(['c0.3', 'j9.1']);
    expect(keysOf('궈')).toEqual(['c0.4', 'j14.1']);
    expect(keysOf('각')).toEqual(['c0.5', 'j0.3', 'k1.0']);
    expect(keysOf('곡')).toEqual(['c0.6', 'j8.3', 'k1.3']);
    expect(keysOf('괵')).toEqual(['c0.7', 'j11.3', 'k1.1']);
    expect(keysOf('낸')).toEqual(['c2.5', 'j1.2', 'k4.2']);
    expect(ALL_KEYS.size).toBe(344);
    expect(COMMON_SYLLABLES.length).toBe(2350);
    expect(new Set(COMMON_SYLLABLES.flatMap(keysOf)).size).toBe(314);
  });
});

describe('완성도', () => {
  it('TC#18 흔한 2,350자 기준으로 빈 상태 0%, 키 전부 100%', () => {
    expect(coverage(new Set())).toBe(0);
    expect(coverage(ALL_KEYS)).toBe(100);
    const one = new Set(keysOf('가'));
    expect(coverage(one)).toBeCloseTo(Math.round((1 / 2350) * 1000) / 10, 5);
  });
});
