import { describe, expect, it } from 'vitest';
import { addStroke, cellsFromRound, clearCell, sentenceCellCount, undoStroke } from '../../src/draw/cells';
import { CELL_SIZE } from '../../src/draw/raster';
import { piecesOf, reviewCell } from '../../src/jamo/split';

describe('화면에 쓰기', () => {
  it('TC#134 문장 칸 수는 칸 만들기와 같은 판정이고, 칸 목록 앞쪽 그만큼이 문장 글자다', () => {
    const round = { sentences: ['가 ㄱ나, AB다!', '라마'], chars: ['바', 'C', '사'] };
    const cells = cellsFromRound(round);
    const n = sentenceCellCount(round);
    expect(n).toBe(5);
    expect(cells.slice(0, n).map((c) => c.syllable)).toEqual(['가', '나', '다', '라', '마']);
    expect(cells.slice(n).map((c) => c.syllable)).toEqual(['바', 'C', '사']);
  });

  it('TC#42 한글 음절마다 칸이 생기고 획 기록·지우기·비우기가 동작한다', () => {
    const cells = cellsFromRound({ sentences: ['가 나!'], chars: ['다'] });
    expect(cells.map((c) => c.syllable)).toEqual(['가', '나', '다']);

    const one = addStroke(cells[0], [[10, 10], [20, 20]]);
    const two = addStroke(one, [[30, 30], [40, 40]]);
    expect(two.strokes).toEqual([[[10, 10], [20, 20]], [[30, 30], [40, 40]]]);
    expect(undoStroke(two).strokes).toEqual([[[10, 10], [20, 20]]]);
    expect(clearCell(two).strokes).toEqual([]);
    expect(cells[0].strokes).toEqual([]);
  });

  it('TC#43 빈 칸은 조각을 만들지 않고, 조각 비트맵은 획 위치를 그대로 담는다', () => {
    expect(reviewCell({ syllable: '가', strokes: [] })).toBeNull();

    const review = reviewCell({
      syllable: '가',
      strokes: [
        [[40, 60], [120, 60], [120, 190]],
        [[170, 30], [170, 226]],
        [[170, 128], [210, 128]],
      ],
    });
    const [cho] = piecesOf(review!);
    expect(cho.bitmap.length).toBe(CELL_SIZE * CELL_SIZE);
    expect(cho.bitmap[60 * CELL_SIZE + 100]).toBe(1);
    expect(cho.bitmap[240 * CELL_SIZE + 10]).toBe(0);
    expect(cho.bitmap[100 * CELL_SIZE + 170]).toBe(0);
  });
});
