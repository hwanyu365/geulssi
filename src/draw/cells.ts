import { keysOf } from '../hangul/jamo';
import { isAscii } from '../latin/ascii';

export type Point = [number, number];
export type Stroke = Point[];

export interface Cell {
  syllable: string;
  strokes: Stroke[];
  /** 쓰던 회차에서 되살린 글씨. 획 좌표는 보관하지 않아 비트맵으로만 남는다. */
  bitmap?: Uint8Array;
}

export function cellsFromRound(round: { sentences: readonly string[]; chars: readonly string[] }): Cell[] {
  const isSyllable = (ch: string) => keysOf(ch).length > 0;
  const syllables = [...[...round.sentences.join('')].filter(isSyllable), ...round.chars.filter((ch) => isSyllable(ch) || isAscii(ch))];
  return syllables.map((syllable) => ({ syllable, strokes: [] }));
}

export const addStroke = (cell: Cell, stroke: Stroke): Cell => ({ ...cell, strokes: [...cell.strokes, stroke] });

export const undoStroke = (cell: Cell): Cell => ({ ...cell, strokes: cell.strokes.slice(0, -1) });

export const clearCell = (cell: Cell): Cell => ({ syllable: cell.syllable, strokes: [] });
