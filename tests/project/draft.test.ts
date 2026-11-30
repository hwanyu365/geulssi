import { describe, expect, it } from 'vitest';
import type { Cell } from '../../src/draw/cells';
import { rasterize } from '../../src/draw/raster';
import { makeDraft, parseDraft, restoreCells, resumable, resumeState } from '../../src/project/draft';
import { newProject } from '../../src/project/project';

const P = newProject({ id: 'p1', name: '지우 글씨', mode: 'kid', now: '2026-11-29T10:00:00.000Z' });
const ROUND = { sentences: ['가나'], chars: ['다'] };
const STROKES = [[[40, 128], [216, 128]]] as Cell['strokes'];

describe('쓰던 회차 보관', () => {
  it('TC#76 보관했다 꺼내면 같고 획 좌표가 없으며 모양이 다르거나 칸이 없으면 버린다', () => {
    const cells: Cell[] = [
      { syllable: '가', strokes: STROKES },
      { syllable: '나', strokes: [] },
      { syllable: '다', strokes: [], bitmap: rasterize(STROKES) },
    ];
    const d = makeDraft({ project: P, round: ROUND, source: 'write', stage: 'write', index: 1, cells, now: '2026-11-29T10:30:00.000Z' });
    expect(d).toMatchObject({ projectId: 'p1', roundNo: 1, source: 'write', stage: 'write', index: 1, round: ROUND, savedAt: '2026-11-29T10:30:00.000Z' });
    expect(JSON.stringify(d)).not.toMatch(/strokes|\[\[/);
    expect(d.cells[1].bitmap).toBeNull();

    const back = parseDraft(JSON.parse(JSON.stringify(d)));
    expect(back).toEqual(d);
    const restored = restoreCells(back!);
    expect(restored.map((c) => c.syllable)).toEqual(['가', '나', '다']);
    expect(restored[0]).toEqual({ syllable: '가', strokes: [], bitmap: rasterize(STROKES) });
    expect(restored[1]).toEqual({ syllable: '나', strokes: [] });
    expect(restored[2].bitmap).toEqual(rasterize(STROKES));

    for (const bad of [null, {}, { ...d, stage: 'x' }, { ...d, cells: [{ syllable: '가', bitmap: 'short' }] }, { ...d, index: -1 }, { ...d, round: { sentences: 'x' } }, { ...d, cells: [] }]) {
      expect(parseDraft(JSON.parse(JSON.stringify(bad)))).toBeNull();
    }
  });

  it('TC#79 보관한 회차 번호가 다음 회차와 같을 때만 이어 쓴다', () => {
    const d = makeDraft({ project: P, round: ROUND, source: 'paper', stage: 'review', index: 0, cells: [], now: '2026-11-29T10:30:00.000Z' });
    expect(resumable(d, P)).toBe(true);
    const advanced = { ...P, rounds: [{ n: 1, sentences: [], chars: [], coverageBefore: 0, coverageAfter: 1, savedAt: '2026-11-29T11:00:00.000Z' }] };
    expect(resumable(d, advanced)).toBe(false);
    expect(resumable({ ...d, projectId: 'other' }, P)).toBe(false);
  });
});

describe('이어 쓰기 상태', () => {
  it('TC#84 쓰기·확인하기 어느 단계로 이어 써도 칸과 칸 번호가 되살아난다', () => {
    const cells: Cell[] = [
      { syllable: '가', strokes: STROKES },
      { syllable: '나', strokes: [] },
    ];
    const base = { project: P, round: ROUND, cells, now: '2026-11-29T10:30:00.000Z' };
    const write = resumeState(makeDraft({ ...base, source: 'write', stage: 'write', index: 5 }));
    expect(write.screen).toBe('write');
    expect(write.index).toBe(1);
    expect(write.cells.map((c) => c.syllable)).toEqual(['가', '나']);

    const review = resumeState(makeDraft({ ...base, source: 'write', stage: 'review', index: 1 }));
    expect(review.screen).toBe('review');
    expect(review.cells.map((c) => c.syllable)).toEqual(['가', '나']);
    expect(review.cells[0].bitmap).toEqual(rasterize(STROKES));
    expect(review.index).toBe(1);
    expect(review.reviews.map((r) => r.syllable)).toEqual(['가']);
  });
});
