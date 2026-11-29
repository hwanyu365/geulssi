import { describe, expect, it } from 'vitest';
import { rasterize } from '../../src/draw/raster';
import { collectPieces, discard, reviewCell, setRole, type Review } from '../../src/jamo/split';
import { buildQueue, canAdvance, checkStatus, jamoParts, pieceSource, restore, undoable } from '../../src/review/flow';

const GA = [[[40, 60], [120, 60], [120, 190]], [[170, 30], [170, 226]], [[170, 128], [210, 128]]] as Review['strokes'];

describe('확인하기 흐름', () => {
  it('TC#85 자모 분해', () => {
    expect(jamoParts('젖')).toEqual([{ role: 'cho', jamo: 'ㅈ' }, { role: 'jung', jamo: 'ㅓ' }, { role: 'jong', jamo: 'ㅈ' }]);
    expect(jamoParts('가')).toEqual([{ role: 'cho', jamo: 'ㄱ' }, { role: 'jung', jamo: 'ㅏ' }]);
    expect(jamoParts('A')).toEqual([]);
  });

  it('TC#86 칸 상태', () => {
    const ga = reviewCell({ syllable: '가', strokes: GA })!;
    expect(checkStatus(ga)).toEqual({ kind: 'ok' });
    expect(checkStatus(setRole(setRole(ga, 1, 'cho'), 2, 'cho'))).toEqual({ kind: 'missing', role: 'jung' });
    expect(checkStatus(setRole(ga, 2, 'jong'))).toEqual({ kind: 'extra' });
    const jeot = reviewCell({ syllable: '젖', strokes: GA })!;
    expect(checkStatus(jeot)).toEqual({ kind: 'missing', role: 'jong' });
  });

  it('TC#87 확인할 칸 목록과 다음 칸', () => {
    const ok = reviewCell({ syllable: '가', strokes: GA })!;
    const bad = reviewCell({ syllable: '젖', strokes: GA })!;
    const reviews = [ok, bad, bad];
    expect(buildQueue(reviews)).toEqual([1, 2]);
    expect(canAdvance(bad)).toBe(false);
    const fixed = setRole(bad, 2, 'jong');
    expect(canAdvance(fixed)).toBe(true);
    expect(canAdvance(discard(bad))).toBe(true);
    expect(buildQueue([ok, bad, bad].map((r, i) => (i === 1 ? fixed : r)))).toEqual([2]);
  });

  it('TC#88 버린 칸 되돌리기', () => {
    const r = reviewCell({ syllable: '젖', strokes: GA })!;
    expect(restore(discard(r))).toEqual(r);
    expect(undoable(discard(r))).toBe(true);
    expect(undoable(restore(setRole(discard(r), 0, 'jung')))).toBe(false);
  });

  it('TC#89 조각이 나온 칸', () => {
    const a = reviewCell({ syllable: '가', strokes: GA })!;
    const b = reviewCell({ syllable: '나', strokes: [[[40, 60], [40, 190], [120, 190]], [[170, 30], [170, 226]], [[170, 128], [210, 128]]] })!;
    const reviews = [discard(a), b, a];
    const pieces = [...collectPieces(reviews).values()];
    expect(pieces.map((p) => pieceSource(reviews, p))).toEqual(pieces.map((p) => (p.from === '나' ? 1 : 2)));
    expect(pieceSource(reviews, { key: 'zz', from: '가', bitmap: rasterize([]) })).toBe(-1);
  });
});
