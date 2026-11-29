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
  '--bg': '#F7F3EA', '--surface': '#FFFDF8', '--text': '#2B2A28', '--text-muted': '#6B655C', '--primary': '#2F4FA8', '--primary-contrast': '#FFFFFF',
  '--border': '#8C8478', '--hairline': '#E4DCCB', '--success': '#2E7D3E', '--warning': '#8A5A00', '--danger': '#B3261E',
  '--jamo-cho': '#C23B4E', '--jamo-jung': '#2E62C4', '--jamo-jong': '#237A34',
};
const DARK = {
  '--bg': '#1C1B19', '--surface': '#262421', '--text': '#EDE8DF', '--text-muted': '#A9A196', '--primary': '#8FA8F0', '--primary-contrast': '#14182A',
  '--border': '#77706A', '--hairline': '#3A3733', '--success': '#7CCB8A', '--warning': '#E8B357', '--danger': '#F28B82',
  '--jamo-cho': '#F07C8A', '--jamo-jung': '#7FA6F2', '--jamo-jong': '#6CC77E',
};

describe('디자인 시스템 토큰', () => {
  it('TC#67 라이트·다크 토큰이 스펙 값과 같고 대비 기준을 넘는다', () => {
    const light = block(':root {');
    const media = block('@media (prefers-color-scheme: dark)');
    const forced = block(':root[data-theme="dark"]');
    for (const [k, v] of Object.entries(LIGHT)) expect(light[k], k).toBe(v);
    for (const [k, v] of Object.entries(DARK)) {
      expect(media[k], k).toBe(v);
      expect(forced[k], k).toBe(v);
    }
    for (const t of [LIGHT, DARK]) {
      for (const fg of ['--text', '--text-muted', '--primary', '--success', '--warning', '--danger', '--jamo-cho', '--jamo-jung', '--jamo-jong']) {
        for (const bg of ['--bg', '--surface']) expect(ratio(t[fg as keyof typeof t], t[bg as keyof typeof t]), `${fg}/${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(ratio(t['--primary-contrast'], t['--primary'])).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['--border'], t['--surface'])).toBeGreaterThanOrEqual(3);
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
});
