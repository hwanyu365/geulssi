import opentype from 'opentype.js';
import { compress } from 'woff2-encoder';
import { ALL_SYLLABLES } from '../hangul/jamo';
import { ASCII_CHARS } from '../latin/ascii';
import type { Piece } from '../jamo/split';
import { ASCENDER, DESCENDER, UNITS_PER_EM, composeAscii, composeSyllable, type ComposedGlyph } from './compose';

export const DEFAULT_NAME = '내 글씨';
const SPACE_ADVANCE = UNITS_PER_EM * 0.3;
const OFL_TEXT = 'This Font Software is licensed under the SIL Open Font License, Version 1.1.';
const OFL_URL = 'https://openfontlicense.org';

export interface FontMeta {
  name: string;
  author: string;
  round: number;
  year: number;
  ofl: boolean;
}

function hash(text: string): string {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(36);
}

export function fontNames(meta: FontMeta) {
  const base = meta.name.trim() || DEFAULT_NAME;
  return {
    familyName: `${base} ${meta.round}회차`,
    copyright: `© ${meta.year} ${meta.author.trim() || base}`,
    postScriptName: `Geulssi-${hash(base)}-R${meta.round}`,
  };
}

export function buildFont(pieces: ReadonlyMap<string, Piece>, meta: FontMeta): ArrayBuffer {
  const glyphs = [
    new opentype.Glyph({ name: '.notdef', advanceWidth: UNITS_PER_EM / 2, path: new opentype.Path() }),
    new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: SPACE_ADVANCE, path: new opentype.Path() }),
  ];
  const chars: [string, ComposedGlyph][] = [
    ...ASCII_CHARS.map((ch) => [ch, composeAscii(ch, pieces)] as [string, ComposedGlyph]),
    ...ALL_SYLLABLES.map((ch) => [ch, composeSyllable(ch, pieces)] as [string, ComposedGlyph]),
  ];
  for (const [ch, g] of chars) {
    if (g.kind === 'missing') continue;
    const path = new opentype.Path();
    for (const loop of g.loops) {
      loop.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.close();
    }
    const cp = ch.charCodeAt(0);
    glyphs.push(new opentype.Glyph({ name: `uni${cp.toString(16).toUpperCase().padStart(4, '0')}`, unicode: cp, advanceWidth: Math.round(g.advance), path }));
  }

  const names = fontNames(meta);
  const font = new opentype.Font({
    ...names,
    styleName: 'Regular',
    unitsPerEm: UNITS_PER_EM,
    ascender: ASCENDER,
    descender: DESCENDER,
    glyphs,
    ...(meta.ofl ? { license: OFL_TEXT, licenseURL: OFL_URL } : {}),
  });
  // opentype.js 는 비운 이름 항목을 공백 한 칸으로 채운다 → OFL 을 고르지 않았으면 라이선스 항목 자체를 뺀다.
  if (!meta.ofl) {
    for (const platform of Object.values(font.names)) {
      delete platform.license;
      delete platform.licenseURL;
    }
  }
  return font.toArrayBuffer();
}

export const toWoff2 = (otf: ArrayBuffer) => compress(new Uint8Array(otf));
