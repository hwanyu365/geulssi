import css from '../../src/ui/theme.css?raw';
import { describe, expect, it } from 'vitest';


function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`no block ${selector}`);
  const open = css.indexOf('{', start);
  let depth = 0;
  let i = open;
  for (; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) break;
  }
  const body = css.slice(open + 1, i);
  const inner = body.includes('{') ? body.slice(body.indexOf('{') + 1, body.lastIndexOf('}')) : body;
  return Object.fromEntries([...inner.matchAll(/(--[a-z-]+)\s*:\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2].toUpperCase()]));
}

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const LIGHT = {
  '--bg': '#EEF0F6', '--surface': '#F8F8FC', '--text': '#1B1F2A', '--text-muted': '#4F566A', '--primary': '#3F4FC9', '--primary-contrast': '#FFFFFF',
  '--border': '#7C8296', '--hairline': '#D9DCE8', '--success': '#23753A', '--warning': '#7A4F00', '--danger': '#B3261E',
  '--jamo-cho': '#B8324A', '--jamo-jung': '#2E5DBE', '--jamo-jong': '#1F7032', '--paper': '#FFFFFF', '--ink': '#1B1F2A', '--guide': '#D9DCE8', '--guide-base': '#8FA8E0',
};
const DARK = {
  '--bg': '#0B0D16', '--surface': '#161A28', '--text': '#E9ECF5', '--text-muted': '#A3AABE', '--primary': '#7CE0C3', '--primary-contrast': '#06231C',
  '--border': '#6D7590', '--hairline': '#262B3C', '--success': '#7CCB8A', '--warning': '#E8B357', '--danger': '#F28B82',
  '--jamo-cho': '#F07C8A', '--jamo-jung': '#7FA6F2', '--jamo-jong': '#6CC77E', '--paper': '#121626', '--ink': '#F2F4FA', '--guide': '#2E3550', '--guide-base': '#5C74C4',
};
const CRAYON = {
  '--bg': '#FFF8E6', '--surface': '#FFFFFF', '--text': '#1E1E1E', '--text-muted': '#5A5142', '--primary': '#2E5DBE', '--primary-contrast': '#FFFFFF',
  '--border': '#1E1E1E', '--hairline': '#E8DCC0', '--success': '#1F7032', '--warning': '#7A4F00', '--danger': '#B3261E',
  '--jamo-cho': '#B8324A', '--jamo-jung': '#2E5DBE', '--jamo-jong': '#1F7032', '--paper': '#FFFFFF', '--ink': '#1E1E1E', '--guide': '#E8DCC0', '--guide-base': '#8FA8E0',
  '--highlight': '#FFC93C',
};
const CRAYON_SELECTOR = '[data-skin="crayon"],\n:root:has(main[data-skin="crayon"]) {';

describe('디자인 시스템 토큰', () => {
  it('TC#67 라이트·다크·크레용 토큰이 스펙 값과 같고 대비 기준을 넘는다', () => {
    const light = block(':root {');
    const media = block('@media (prefers-color-scheme: dark)');
    const forced = block(':root[data-theme="dark"]');
    for (const [k, v] of Object.entries(LIGHT)) expect(light[k], k).toBe(v);
    for (const [k, v] of Object.entries(DARK)) {
      expect(media[k], k).toBe(v);
      expect(forced[k], k).toBe(v);
    }
    const crayon = block(CRAYON_SELECTOR);
    for (const [k, v] of Object.entries(CRAYON)) expect(crayon[k], k).toBe(v);
    for (const t of [LIGHT, DARK, CRAYON]) {
      for (const fg of ['--text', '--text-muted', '--primary', '--success', '--warning', '--danger', '--jamo-cho', '--jamo-jung', '--jamo-jong']) {
        for (const bg of ['--bg', '--surface']) expect(ratio(t[fg as keyof typeof t], t[bg as keyof typeof t]), `${fg}/${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(ratio(t['--primary-contrast'], t['--primary'])).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['--border'], t['--surface'])).toBeGreaterThanOrEqual(3);
      for (const fg of ['--ink', '--jamo-cho', '--jamo-jung', '--jamo-jong']) expect(ratio(t[fg as keyof typeof t], t['--paper']), `${fg}/--paper`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('TC#75 누를 수 있는 것의 최소 높이·너비는 44px 이상이다', () => {
    const vars: Record<string, number> = {};
    for (const m of css.matchAll(/(--[a-z-]+)\s*:\s*(\d+)px/g)) vars[m[1]] ??= Number(m[2]);
    const px = (v: string) => {
      const ref = v.match(/^var\((--[a-z-]+)\)$/);
      return ref ? vars[ref[1]] : Number(v.replace('px', ''));
    };
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
    const interactive = rules.filter((r) => /(^|[\s,.>])(button|\.btn[a-z-]*|summary|label|\.choice|\.size)(?![a-z-])/.test(r.sel));
    expect(interactive.length).toBeGreaterThan(5);
    for (const r of interactive) {
      for (const m of r.body.matchAll(/(?:^|;|\s)(min-height|height|width)\s*:\s*([^;]+);/g)) {
        if (m[2].includes('%') || m[2] === 'auto') continue;
        expect(px(m[2].trim()), `${r.sel} ${m[1]}: ${m[2]}`).toBeGreaterThanOrEqual(44);
      }
    }
  });

  it('TC#68 글꼴 파일을 싣지 않는다', () => {
    expect(css).not.toMatch(/@font-face/);
    expect(css).not.toMatch(/url\([^)]*\.(woff2?|ttf|otf)/);
    expect(css).toMatch(/--font-ui:\s*system-ui/);
    expect(css).toMatch(/font-family:\s*var\(--font-ui\)/);
  });

  it('TC#98 크레용 토큰은 크레용 화면과 아이 작업 카드에 걸리고 다크 규칙보다 뒤에 있어 다크에서도 밝다', () => {
    const at = css.indexOf(CRAYON_SELECTOR);
    expect(at).toBeGreaterThan(css.indexOf(':root[data-theme="dark"]'));
    expect(at).toBeGreaterThan(css.indexOf('@media (prefers-color-scheme: dark)'));
    expect(block(CRAYON_SELECTOR)).toMatchObject({ '--bg': '#FFF8E6' });
    const body = css.slice(at, css.indexOf('}', at));
    expect(body).toMatch(/color-scheme:\s*light/);
    expect(body).toMatch(/[\s;{]color:\s*var\(--text\)/);
  });

  it('TC#100 뒤 흐림은 허용한 큰 면에만 있고 미지원·투명도 줄이기에서는 불투명 면이다', () => {
    const ALLOWED = new Set(['.card', '.actions']);
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
    const blurred = rules.filter((r) => /(?:^|[;\s])(?:-webkit-)?backdrop-filter\s*:\s*(?!\s)(?!none)/.test(r.body));
    expect(blurred.length).toBeGreaterThan(0);
    for (const r of blurred) for (const sel of r.sel.split(',')) expect(ALLOWED.has(sel.trim()), sel.trim()).toBe(true);
    for (const guard of ['@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))', '@media (prefers-reduced-transparency: reduce)']) {
      const start = css.indexOf(guard);
      expect(start, guard).toBeGreaterThan(-1);
      const body = css.slice(start, css.indexOf('}\n}', start));
      for (const sel of ALLOWED) expect(body, `${guard} ${sel}`).toContain(sel);
      expect(body).toMatch(/background:\s*var\(--surface\)/);
      expect(body).toMatch(/backdrop-filter:\s*none/);
    }
  });
});
