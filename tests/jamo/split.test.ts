import { describe, expect, it } from 'vitest';
import type { Stroke } from '../../src/draw/cells';
import { keysOf } from '../../src/hangul/jamo';
import { planRound } from '../../src/plan/select';
import { canProceed, collectKeys, discard, piecesOf, reviewCell, reviewOrder, setRole } from '../../src/jamo/split';

const GA: Stroke[] = [
  [[40, 60], [165, 60], [165, 190]],
  [[170, 30], [170, 226]],
  [[170, 128], [210, 128]],
];

const GAK_TOP: Stroke[] = [
  [[40, 40], [120, 40], [120, 110]],
  [[170, 20], [170, 140]],
  [[170, 80], [205, 80]],
];
const GAK: Stroke[] = [...GAK_TOP, [[60, 170], [190, 170], [190, 230]]];

describe('자모 분리', () => {
  it('TC#45 맞닿은 획도 획 단위로 역할에 배정되고 벌에 맞는 키의 조각이 생긴다', () => {
    const review = reviewCell({ syllable: '가', strokes: GA })!;
    expect(review.roles).toEqual(['cho', 'jung', 'jung']);
    expect(review.needsCheck).toBe(false);
    expect(piecesOf(review).map((p) => p.key)).toEqual(keysOf('가'));

    const gak = reviewCell({ syllable: '각', strokes: GAK })!;
    expect(gak.roles).toEqual(['cho', 'jung', 'jung', 'jong']);
    expect(piecesOf(gak).map((p) => p.key)).toEqual(keysOf('각'));
  });

  it('TC#13 필요한 역할에 획이 없으면 확인 필요가 되고 맨 앞에 온다', () => {
    const ok = reviewCell({ syllable: '가', strokes: GA })!;
    const missing = reviewCell({ syllable: '각', strokes: GAK_TOP })!;
    expect(missing.needsCheck).toBe(true);
    expect(piecesOf(missing)).toEqual([]);
    expect(reviewOrder([ok, missing])).toEqual([missing, ok]);
  });
});

describe('확인·고치기', () => {
  it('TC#14 확인 필요 칸이 남으면 넘어갈 수 없고, 고치거나 버리면 넘어갈 수 있다', () => {
    const ok = reviewCell({ syllable: '가', strokes: GA })!;
    const missing = reviewCell({ syllable: '각', strokes: GAK_TOP })!;
    expect(canProceed([ok, missing])).toBe(false);
    expect(canProceed([ok, discard(missing)])).toBe(true);
    expect(canProceed([ok, setRole(missing, 2, 'jong')])).toBe(true);
    expect(canProceed([ok])).toBe(true);
  });

  it('TC#15 획의 역할을 바꾸면 조각이 다시 만들어지고 성공 여부가 다시 정해진다', () => {
    const gak = reviewCell({ syllable: '각', strokes: GAK })!;
    const wrong = setRole(gak, 3, 'jung');
    expect(wrong.needsCheck).toBe(true);
    expect(piecesOf(wrong)).toEqual([]);

    const fixed = setRole(wrong, 3, 'jong');
    expect(fixed.needsCheck).toBe(false);
    const jong = piecesOf(fixed).find((p) => p.key === keysOf('각')[2])!;
    expect(jong.bitmap[170 * 256 + 120]).toBe(1);
    expect(jong.bitmap[40 * 256 + 80]).toBe(0);

    const noBatchim = setRole(reviewCell({ syllable: '가', strokes: GA })!, 2, 'jong');
    expect(noBatchim.needsCheck).toBe(true);
  });

  it('TC#16 버린 칸의 키는 모은 키에서 빠지고 다음 고르기가 다시 채운다', () => {
    const ga = reviewCell({ syllable: '가', strokes: GA })!;
    const gak = discard(reviewCell({ syllable: '각', strokes: GAK })!);
    const have = collectKeys([ga, gak]);
    const lost = keysOf('각').filter((k) => !have.has(k));
    expect(lost.length).toBeGreaterThan(0);

    const next = planRound(have, { sentences: 0, chars: 'all' });
    const got = new Set(next.chars.flatMap(keysOf));
    for (const k of lost) expect(got.has(k)).toBe(true);
  });
});
