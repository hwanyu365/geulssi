import opentype from 'opentype.js';
import { describe, expect, it } from 'vitest';
import { cellsFromRound } from '../../src/draw/cells';
import { rasterize } from '../../src/draw/raster';
import { buildFont } from '../../src/font/build';
import { composeAscii } from '../../src/font/compose';
import { coverage } from '../../src/hangul/coverage';
import { piecesOf, reviewBitmap, reviewCell } from '../../src/jamo/split';
import { ASCII_CHARS, BASELINE, X_HEIGHT, asciiCount, asciiKey, planAscii } from '../../src/latin/ascii';
import { layoutRound } from '../../src/paper/layout';
import { LINE, TALL, piece } from '../font/fixtures';

describe('영문·숫자·기호', () => {
  it('TC#46 남은 ASCII 만 숫자·대문자·소문자·기호 순으로 고르고, 종이 줄은 종류마다 바뀐다', () => {
    expect(ASCII_CHARS).toHaveLength(94);
    expect(ASCII_CHARS.slice(0, 12).join('')).toBe('0123456789AB');
    expect(ASCII_CHARS[36]).toBe('a');
    expect(ASCII_CHARS[62]).toBe('!');

    const all = planAscii(new Set());
    expect(all.sentences).toEqual([]);
    expect(all.chars).toEqual(ASCII_CHARS);

    const have = new Set([asciiKey('0'), asciiKey('A'), 'c0.0']);
    const rest = planAscii(have);
    expect(rest.chars).toHaveLength(92);
    expect(rest.chars).not.toContain('0');
    expect(rest.chars).not.toContain('A');

    expect(cellsFromRound({ sentences: [], chars: ['7', 'g', '?'] }).map((c) => c.syllable)).toEqual(['7', 'g', '?']);

    const page = layoutRound({ sentences: [], chars: ['0', '1', 'A', 'a', 'b', '!'] }).pages[0];
    expect(page.map((c) => [c.syllable, c.row, c.col])).toEqual([
      ['0', 0, 0],
      ['1', 0, 1],
      ['A', 1, 0],
      ['a', 2, 0],
      ['b', 2, 1],
      ['!', 3, 0],
    ]);
    const full = layoutRound({ sentences: [], chars: ASCII_CHARS }).pages;
    expect(full).toHaveLength(1);

    expect(planAscii(new Set(ASCII_CHARS.map(asciiKey))).chars).toEqual([]);
  });

  it('TC#62 영문·숫자 칸은 확인 필요 없이 잉크 전부가 a{코드포인트} 조각 하나다', () => {
    const strokes = [...LINE, ...TALL];
    const screen = reviewCell({ syllable: 'g', strokes })!;
    expect(screen.needsCheck).toBe(false);
    expect(piecesOf(screen)).toEqual([{ key: 'a103', from: 'g', bitmap: rasterize(strokes) }]);

    const bitmap = rasterize(strokes);
    const photo = reviewBitmap('A', bitmap)!;
    expect(photo.needsCheck).toBe(false);
    expect(piecesOf(photo)).toEqual([{ key: 'a65', from: 'A', bitmap }]);

    const keys = new Set(['a65', 'a103']);
    expect(coverage(keys)).toBe(0);
    expect(asciiCount(keys)).toBe(2);
    expect(asciiCount(new Set(['c0.0']))).toBe(0);
  });

  it('TC#63 쓴 글자만 폰트에 들어가고 칸 기준선이 폰트 기준선 0 에 놓인다', () => {
    expect(BASELINE).toBe(225);
    expect(X_HEIGHT).toBe(123);

    const onBaseline = piece(asciiKey('_'), [[[60, BASELINE], [200, BASELINE]]], '_');
    const g = composeAscii('_', new Map([[onBaseline.key, onBaseline]]));
    expect(g.kind).toBe('own');
    const ys = g.loops.flat().map((p) => p[1]);
    expect(Math.abs((Math.min(...ys) + Math.max(...ys)) / 2)).toBeLessThan(5);
    expect(composeAscii('B', new Map()).kind).toBe('missing');

    const pieces = new Map([piece('a65', TALL, 'A'), piece('c0.0', LINE)].map((p) => [p.key, p]));
    const buf = buildFont(pieces, { name: 'x', author: '', round: 1, year: 2026, ofl: false });
    const font = opentype.parse(buf);
    expect(font.charToGlyphIndex('A')).toBeGreaterThan(0);
    expect(font.charToGlyphIndex('B')).toBe(0);
    const glyph = font.charToGlyph('A');
    expect(glyph.advanceWidth).toBeGreaterThan(100);
  });
});
