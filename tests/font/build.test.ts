import opentype from 'opentype.js';
import { decompress } from 'woff2-encoder';
import { describe, expect, it } from 'vitest';
import lock from '../../package-lock.json';
import { ALL_KEYS } from '../../src/hangul/jamo';
import { buildFont, toWoff2 } from '../../src/font/build';
import { LINE, TALL, piece } from './fixtures';

const SMALL = new Map([piece('c0.0', LINE), piece('j0.1', TALL)].map((p) => [p.key, p]));
const read = (buf: ArrayBuffer | Uint8Array) => {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return opentype.parse(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer);
};

describe('폰트 내려받기', () => {
  it('TC#20 패밀리 이름·저작권에 이름과 만든 사람이 들어가고, 비면 기본값이 들어간다', async () => {
    const font = read(buildFont(SMALL, { name: '지우 글씨', author: '김지우', round: 1, year: 2026, ofl: false }));
    expect(font.getEnglishName('fontFamily')).toBe('지우 글씨 1회차');
    expect(font.getEnglishName('copyright')).toBe('© 2026 김지우');

    const blank = read(buildFont(SMALL, { name: ' ', author: '', round: 1, year: 2026, ofl: false }));
    expect(blank.getEnglishName('fontFamily')).toBe('내 글씨 1회차');
    expect(blank.getEnglishName('copyright')).toBe('© 2026 내 글씨');

    const woff2 = await toWoff2(buildFont(SMALL, { name: '지우 글씨', author: '김지우', round: 1, year: 2026, ofl: false }));
    const back = read(await decompress(woff2));
    expect(back.getEnglishName('fontFamily')).toBe('지우 글씨 1회차');
    expect(back.getEnglishName('copyright')).toBe('© 2026 김지우');
  });

  it('TC#47 OFL 을 고르면 라이선스 문구·URL 이 들어가고, 아니면 비어 있다', () => {
    const ofl = read(buildFont(SMALL, { name: 'a', author: 'b', round: 1, year: 2026, ofl: true }));
    expect(ofl.getEnglishName('license')).toContain('SIL Open Font License, Version 1.1');
    expect(ofl.getEnglishName('licenseURL')).toBe('https://openfontlicense.org');

    const plain = read(buildFont(SMALL, { name: 'a', author: 'b', round: 1, year: 2026, ofl: false }));
    expect(plain.getEnglishName('license') ?? '').toBe('');
    expect(plain.getEnglishName('licenseURL') ?? '').toBe('');
  });

  it('TC#48 회차가 다르면 패밀리·PostScript 이름이 달라지고 PostScript 이름은 ASCII 다', () => {
    const r2 = read(buildFont(SMALL, { name: '지우 글씨', author: '', round: 2, year: 2026, ofl: false }));
    const r3 = read(buildFont(SMALL, { name: '지우 글씨', author: '', round: 3, year: 2026, ofl: false }));
    expect(r2.getEnglishName('fontFamily')).not.toBe(r3.getEnglishName('fontFamily'));
    const ps2 = r2.getEnglishName('postScriptName');
    const ps3 = r3.getEnglishName('postScriptName');
    expect(ps2).not.toBe(ps3);
    expect(ps2).toMatch(/^[A-Za-z0-9-]+$/);
  });

  it('TC#21 344개 키를 모두 채운 폰트에 한글 11,172자가 들어 있고 opentype.js 는 2.0 이상이다', () => {
    const all = new Map([...ALL_KEYS].map((k) => [k, piece(k, LINE)]));
    const font = read(buildFont(all, { name: 'full', author: '', round: 1, year: 2026, ofl: false }));
    let hangul = 0;
    for (let cp = 0xac00; cp < 0xac00 + 11172; cp++) if (font.charToGlyphIndex(String.fromCharCode(cp)) > 0) hangul++;
    expect(hangul).toBe(11172);

    const version = (lock.packages as Record<string, { version?: string }>)['node_modules/opentype.js'].version!;
    expect(Number(version.split('.')[0])).toBeGreaterThanOrEqual(2);
  }, 60000);
});
