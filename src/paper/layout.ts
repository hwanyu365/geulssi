import { asciiKind, isAscii } from '../latin/ascii';

type Rect = [number, number, number, number];

export const PAGE = { w: 210, h: 297 };
export const FIDUCIALS = [
  { cx: 12, cy: 12, size: 8, hollow: true },
  { cx: 198, cy: 12, size: 8, hollow: false },
  { cx: 198, cy: 285, size: 8, hollow: false },
  { cx: 12, cy: 285, size: 8, hollow: false },
];
export const HOLE = 3;
export const PAGE_CODE = { x0: 96, y: 10, size: 4, gap: 2 };
export const GRID = { cols: 10, rows: 12, x0: 18, y0: 49, x1: 192, y1: 278 };
export const GUIDE: Rect = [18, 22, 174, 20];
export const MAX_PAGES = 7;
const LABEL_H = 3.8;
const BOX = 14.6;

export interface PaperCell {
  syllable: string;
  row: number;
  col: number;
  /** 쓰는 네모 [x, y, w, h] mm */
  box: Rect;
  /** 쓸 글자를 인쇄하는 자리 */
  label: Rect;
}

export const pageBits = (page: number): boolean[] => [0, 1, 2].map((b) => ((page >> b) & 1) === 1);

const isSyllable = (ch: string) => ch >= '가' && ch <= '힣';

function lineOf(sentence: string): string[] {
  const out: string[] = [];
  for (const ch of sentence.trim()) {
    if (isSyllable(ch)) out.push(ch);
    else if (/\s/.test(ch) && out.length && out[out.length - 1] !== ' ') out.push(' ');
  }
  while (out[out.length - 1] === ' ') out.pop();
  return out;
}

function cellAt(syllable: string, row: number, col: number): PaperCell {
  const cw = (GRID.x1 - GRID.x0) / GRID.cols;
  const ch = (GRID.y1 - GRID.y0) / GRID.rows;
  const x = GRID.x0 + col * cw + (cw - BOX) / 2;
  const y = GRID.y0 + row * ch;
  return { syllable, row, col, label: [x, y, BOX, LABEL_H], box: [x, y + LABEL_H + (ch - LABEL_H - BOX) / 2, BOX, BOX] };
}

/** 회차의 쓸 내용을 쪽·칸에 놓는다. 7쪽을 넘는 글자는 overflow 로 돌려준다. */
export function layoutRound(round: { sentences: readonly string[]; chars: readonly string[] }): { pages: PaperCell[][]; overflow: string[] } {
  const rows: string[][] = [];
  const push = (line: string[]) => {
    for (let i = 0; i < line.length; i += GRID.cols) {
      const row = line.slice(i, i + GRID.cols);
      if (row[0] === ' ') row.shift();
      if (row.length) rows.push(row);
    }
  };
  for (const s of round.sentences) push(lineOf(s));
  push(round.chars.filter(isSyllable));
  const ascii = round.chars.filter(isAscii);
  for (const kind of new Set(ascii.map(asciiKind))) push(ascii.filter((ch) => asciiKind(ch) === kind));

  const limit = MAX_PAGES * GRID.rows;
  const pages: PaperCell[][] = [];
  rows.slice(0, limit).forEach((row, r) => {
    const p = Math.floor(r / GRID.rows);
    (pages[p] ??= []).push(...row.map((s, c) => cellAt(s, r % GRID.rows, c)));
  });
  const overflow = rows.slice(limit).flat().filter((s) => s !== ' ');
  return { pages, overflow };
}
