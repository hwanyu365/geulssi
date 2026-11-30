import css from '../../src/ui/theme.css?raw';
import entry from '../../src/main.tsx?raw';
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
  '--bg': '#F7F6F2', '--surface': '#FFFFFF', '--text': '#141414', '--text-muted': '#57534C', '--primary': '#141414', '--primary-contrast': '#F7F6F2', '--accent': '#C2331C',
  '--border': '#8A847A', '--hairline': '#DDD9D0', '--success': '#1F7032', '--warning': '#7A4F00', '--danger': '#B3261E',
  '--jamo-cho': '#B8324A', '--jamo-jung': '#2E5DBE', '--jamo-jong': '#1F7032', '--paper': '#FFFFFF', '--ink': '#141414', '--guide': '#E8CFC8', '--guide-base': '#8FA8E0',
};
const DARK = {
  '--bg': '#121211', '--surface': '#1A1918', '--text': '#EFEDE6', '--text-muted': '#A8A298', '--primary': '#EFEDE6', '--primary-contrast': '#121211', '--accent': '#FF6B4F',
  '--border': '#7D776D', '--hairline': '#2C2A27', '--success': '#7CCB8A', '--warning': '#E8B357', '--danger': '#F28B82',
  '--jamo-cho': '#F07C8A', '--jamo-jung': '#7FA6F2', '--jamo-jong': '#6CC77E', '--paper': '#1A1918', '--ink': '#F5F3EE', '--guide': '#4A3430', '--guide-base': '#5C74C4',
};
const CRAYON = {
  '--bg': '#FFF6DF', '--surface': '#FFFFFF', '--text': '#141414', '--text-muted': '#5A5142', '--primary': '#141414', '--primary-contrast': '#FFFFFF', '--accent': '#B8324A',
  '--border': '#141414', '--hairline': '#E8DCC0', '--success': '#1F7032', '--warning': '#7A4F00', '--danger': '#B3261E',
  '--jamo-cho': '#B8324A', '--jamo-jung': '#2E5DBE', '--jamo-jong': '#1F7032', '--paper': '#FFFFFF', '--ink': '#141414', '--guide': '#EADFC6', '--guide-base': '#8FA8E0',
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
      for (const fg of ['--text', '--text-muted', '--primary', '--accent', '--success', '--warning', '--danger', '--jamo-cho', '--jamo-jung', '--jamo-jong']) {
        for (const bg of ['--bg', '--surface']) expect(ratio(t[fg as keyof typeof t], t[bg as keyof typeof t]), `${fg}/${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(ratio(t['--primary-contrast'], t['--primary'])).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['--border'], t['--surface'])).toBeGreaterThanOrEqual(3);
      expect(ratio(t['--border'], t['--bg'])).toBeGreaterThanOrEqual(3);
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

  it('TC#68 화면 글꼴은 Pretendard 분할 파일 한 종이고 다른 글꼴 파일·외부 글꼴 주소가 없다', () => {
    expect(css).not.toMatch(/@font-face/);
    expect(css).not.toMatch(/url\([^)]*\.(woff2?|ttf|otf)/);
    expect(css).not.toMatch(/fonts\.(googleapis|gstatic)|cdn\.jsdelivr|unpkg/);
    expect(css).toMatch(/--font-ui:\s*"Pretendard Variable",\s*Pretendard,\s*system-ui/);
    expect(css).toMatch(/font-family:\s*var\(--font-ui\)/);
    const fonts = [...entry.matchAll(/import\s+'([^']+\.css)'/g)].map((m) => m[1]).filter((f) => f !== './ui/theme.css');
    expect(fonts).toEqual(['pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css']);
  });

  it('TC#98 크레용 토큰은 크레용 화면과 아이 작업 카드에 걸리고 다크 규칙보다 뒤에 있어 다크에서도 밝다', () => {
    const at = css.indexOf(CRAYON_SELECTOR);
    expect(at).toBeGreaterThan(css.indexOf(':root[data-theme="dark"]'));
    expect(at).toBeGreaterThan(css.indexOf('@media (prefers-color-scheme: dark)'));
    expect(block(CRAYON_SELECTOR)).toMatchObject({ '--bg': '#FFF6DF' });
    const body = css.slice(at, css.indexOf('}', at));
    expect(body).toMatch(/color-scheme:\s*light/);
    expect(body).toMatch(/[\s;{]color:\s*var\(--text\)/);
  });

  it('TC#100 뒤 흐림·바탕 빛이 없고 그림자는 크레용 토큰에만 있다', () => {
    expect(css).not.toMatch(/backdrop-filter/);
    expect(css).not.toMatch(/radial-gradient/);
    expect(css).not.toMatch(/--glass|--glow|--blur/);
    for (const sel of [':root {', ':root[data-theme="dark"]']) {
      const body = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
      expect(body, sel).toMatch(/--shadow-1:\s*none;/);
      expect(body.includes('--btn-shadow') ? body : '--btn-shadow: none;', sel).toMatch(/--btn-shadow:\s*none;/);
    }
    const crayon = css.slice(css.indexOf(CRAYON_SELECTOR), css.indexOf('}', css.indexOf(CRAYON_SELECTOR)));
    expect(crayon).toMatch(/--shadow-1:\s*4px 4px 0/);
  });
});
