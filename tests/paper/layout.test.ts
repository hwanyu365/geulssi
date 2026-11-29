import { describe, expect, it } from 'vitest';
import { FIDUCIALS, GRID, GUIDE, PAGE, PAGE_CODE, layoutRound, pageBits } from '../../src/paper/layout';

const inside = ([x, y, w, h]: number[]) => x >= 0 && y >= 0 && x + w <= PAGE.w && y + h <= PAGE.h;
const overlap = (a: number[], b: number[]) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

describe('쓰기 종이 배치', () => {
  it('TC#5 모든 칸·표시가 종이 안에 있고 서로 겹치지 않는다', () => {
    const { pages } = layoutRound({ sentences: [], chars: Array(300).fill('가') });
    const marks = [
      GUIDE,
      ...FIDUCIALS.map((f) => [f.cx - f.size / 2, f.cy - f.size / 2, f.size, f.size]),
      ...[0, 1, 2].map((b) => [PAGE_CODE.x0 + b * (PAGE_CODE.size + PAGE_CODE.gap), PAGE_CODE.y, PAGE_CODE.size, PAGE_CODE.size]),
    ];
    for (const cells of pages) {
      const boxes = [...marks, ...cells.flatMap((c) => [c.box, c.label])];
      for (const b of boxes) expect(inside(b)).toBe(true);
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i], boxes[j])).toBe(false);
    }
  });

  it('TC#6 문장 줄·띄어쓰기·문장부호·쪽 번호·넘친 칸', () => {
    const { pages, overflow } = layoutRound({ sentences: ['가나 다!', '라마'], chars: ['바'] });
    const cells = pages[0];
    expect(cells.map((c) => c.syllable)).toEqual(['가', '나', ' ', '다', '라', '마', '바']);
    expect(cells.map((c) => [c.row, c.col])).toEqual([[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [2, 0]]);
    expect(overflow).toEqual([]);

    const long = layoutRound({ sentences: ['가'.repeat(25)], chars: [] }).pages[0];
    expect(long.filter((c) => c.row === 0)).toHaveLength(GRID.cols);
    expect(long.filter((c) => c.row === 2)).toHaveLength(5);

    const bits = [1, 2, 3, 4, 5, 6, 7].map((p) => pageBits(p).join());
    expect(new Set(bits).size).toBe(7);

    const big = layoutRound({ sentences: [], chars: Array(900).fill('가') });
    expect(big.pages).toHaveLength(7);
    expect(big.pages.flat()).toHaveLength(840);
    expect(big.overflow).toHaveLength(60);
  });
});
