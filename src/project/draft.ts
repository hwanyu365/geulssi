import type { Cell } from '../draw/cells';
import { rasterize } from '../draw/raster';
import { reviewCell, type Review } from '../jamo/split';
import { packBitmap, unpackBitmap } from './bitmap';
import type { Project } from './project';

export type DraftSource = 'write' | 'paper';
export type DraftStage = 'write' | 'review';

export interface Draft {
  projectId: string;
  roundNo: number;
  source: DraftSource;
  stage: DraftStage;
  index: number;
  round: { sentences: string[]; chars: string[] };
  cells: { syllable: string; bitmap: string | null }[];
  savedAt: string;
}

function inkOf(cell: Cell): Uint8Array | null {
  if (!cell.strokes.length && !cell.bitmap) return null;
  const drawn = rasterize(cell.strokes);
  return cell.bitmap ? cell.bitmap.map((v, i) => v | drawn[i]) : drawn;
}

export function makeDraft(o: {
  project: Project;
  round: { sentences: readonly string[]; chars: readonly string[] };
  source: DraftSource;
  stage: DraftStage;
  index: number;
  cells: readonly Cell[];
  now: string;
}): Draft {
  return {
    projectId: o.project.id,
    roundNo: o.project.rounds.length + 1,
    source: o.source,
    stage: o.stage,
    index: o.index,
    round: { sentences: [...o.round.sentences], chars: [...o.round.chars] },
    cells: o.cells.map((c) => {
      const ink = inkOf(c);
      return { syllable: c.syllable, bitmap: ink ? packBitmap(ink) : null };
    }),
    savedAt: o.now,
  };
}

/** 확인하기 단계의 칸들(사진 결과 포함)을 칸 비트맵으로 되돌린다. */
export function cellsFromReviews(reviews: readonly Review[]): Cell[] {
  return reviews.map((r) => {
    if (!r.masks) return { syllable: r.syllable, strokes: r.strokes };
    const bitmap = new Uint8Array(r.masks[0]?.length ?? 0);
    for (const m of r.masks) for (let i = 0; i < m.length; i++) bitmap[i] |= m[i];
    return { syllable: r.syllable, strokes: [], bitmap };
  });
}

export const restoreCells = (d: Draft): Cell[] =>
  d.cells.map((c) => (c.bitmap ? { syllable: c.syllable, strokes: [], bitmap: unpackBitmap(c.bitmap) } : { syllable: c.syllable, strokes: [] }));

export const resumable = (d: Draft, p: Project) => d.projectId === p.id && d.roundNo === p.rounds.length + 1;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

function isBitmap(v: unknown): boolean {
  if (typeof v !== 'string') return false;
  try {
    return atob(v).length === 8192;
  } catch {
    return false;
  }
}

export function parseDraft(v: unknown): Draft | null {
  if (!isObject(v)) return null;
  const { projectId, roundNo, source, stage, index, round, cells, savedAt } = v;
  if (typeof projectId !== 'string' || !isCount(roundNo) || !isCount(index) || typeof savedAt !== 'string') return null;
  if ((source !== 'write' && source !== 'paper') || (stage !== 'write' && stage !== 'review')) return null;
  if (!isObject(round) || !isStrings(round.sentences) || !isStrings(round.chars) || !Array.isArray(cells) || !cells.length) return null;
  const out: Draft['cells'] = [];
  for (const c of cells) {
    if (!isObject(c) || typeof c.syllable !== 'string' || (c.bitmap !== null && !isBitmap(c.bitmap))) return null;
    out.push({ syllable: c.syllable, bitmap: c.bitmap as string | null });
  }
  return { projectId, roundNo, source, stage, index, round: { sentences: [...round.sentences], chars: [...round.chars] }, cells: out, savedAt };
}

/** 보관한 회차를 이어 쓸 화면과 상태. 확인하기 단계여도 칸을 되살려 두어 다시 쓰기로 돌아갈 수 있게 한다. */
export function resumeState(d: Draft): { screen: DraftStage; cells: Cell[]; index: number; reviews: Review[] } {
  const cells = restoreCells(d);
  const index = Math.max(0, Math.min(d.index, cells.length - 1));
  const reviews = d.stage === 'review' ? cells.map(reviewCell).filter((r): r is Review => r !== null) : [];
  return { screen: d.stage, cells, index, reviews };
}
