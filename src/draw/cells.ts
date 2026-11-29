import { keysOf } from '../hangul/jamo';

export type Point = [number, number];
export type Stroke = Point[];

export interface Cell {
  syllable: string;
  strokes: Stroke[];
}

export function cellsFromRound(round: { sentences: readonly string[]; chars: readonly string[] }): Cell[] {
  const syllables = [...round.sentences.join(''), ...round.chars].filter((ch) => keysOf(ch).length > 0);
  return syllables.map((syllable) => ({ syllable, strokes: [] }));
}

export const addStroke = (cell: Cell, stroke: Stroke): Cell => ({ ...cell, strokes: [...cell.strokes, stroke] });

export const undoStroke = (cell: Cell): Cell => ({ ...cell, strokes: cell.strokes.slice(0, -1) });

export const clearCell = (cell: Cell): Cell => ({ ...cell, strokes: [] });
