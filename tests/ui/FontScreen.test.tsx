// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FontScreen } from '../../src/ui/FontScreen';
import type { Piece } from '../../src/jamo/split';
import { kindOf, summarize } from '../../src/font/compose';
import { keysOf } from '../../src/hangul/jamo';

const host = document.createElement('div');
document.body.append(host);
let workers = 0;

beforeEach(() => {
  workers = 0;
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        workers++;
      }
      postMessage() {}
      terminate() {}
    },
  );
});
afterEach(() => {
  act(() => render(null, host));
  vi.unstubAllGlobals();
});

const show = (pieces: Map<string, Piece>) =>
  act(() => render(<FontScreen pieces={pieces} round={1} defaultName="내 글씨" adjust={{ strength: 40, stroke: true }} onAdjust={() => {}} />, host));

const change = (el: Element | null, set: (e: HTMLInputElement) => void) =>
  act(() => {
    const input = el as HTMLInputElement;
    set(input);
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

const A: Piece = { key: 'a65', from: 'A', bitmap: new Uint8Array(256 * 256) };

describe('폰트 받기 화면 구성', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'Worker',
      class {
        onmessage: ((e: { data: unknown }) => void) | null = null;
        postMessage() {
          setTimeout(() => this.onmessage?.({ data: { type: 'otf', otf: new ArrayBuffer(8), ms: 1 } }), 0);
        }
        terminate() {}
      },
    );
    vi.stubGlobal(
      'FontFace',
      class {
        load() {
          return Promise.resolve(this);
        }
      },
    );
    Object.defineProperty(document, 'fonts', { configurable: true, value: { add() {}, delete() {} } });
    URL.createObjectURL = () => 'blob:font';
    URL.revokeObjectURL = () => {};
  });

  it('TC#127 요약 줄·이름·도구 막대·견본 줄·받기 패널이 있고 크기를 고르면 첫 줄 크기가 바뀐다', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    show(new Map([[A.key, A]]));
    await act(() => new Promise((r) => setTimeout(r, 10)));
    const meta = host.querySelector('.font-meta')?.textContent ?? '';
    for (const t of ['OTF · WOFF2', '한글 11,172자', '영문·숫자 1 / 94', '1회차까지', '완성도 0%', '내 글씨 0자']) expect(meta).toContain(t);
    expect(host.querySelector('h1.font-name')?.textContent).toBe('내 글씨');
    expect(host.querySelector('.font-tools #preview-text')).not.toBeNull();
    const sizes = [...host.querySelectorAll('[aria-label="미리보기 크기"] button')] as HTMLButtonElement[];
    expect(sizes.map((b) => b.textContent)).toEqual(['24', '48', '96', '144']);
    expect(sizes.find((b) => b.getAttribute('aria-pressed') === 'true')?.textContent).toBe('96');

    const lines = () => [...host.querySelectorAll('.font-line')];
    expect(lines().length).toBe(3);
    expect(lines().map((l) => l.querySelector('.font-size')?.textContent)).toEqual(['96 PX', '32 PX', '24 PX']);
    expect((lines()[0].querySelector('.preview') as HTMLElement).style.fontSize).toBe('96px');
    act(() => sizes[1].click());
    expect((lines()[0].querySelector('.preview') as HTMLElement).style.fontSize).toBe('48px');
    expect(lines()[0].querySelector('.font-size')?.textContent).toBe('48 PX');
    for (const l of lines()) expect(l.querySelector('.glyph-missing')).not.toBeNull();
    const a = [...lines()[2].querySelectorAll('.preview span')].find((s) => s.textContent === 'A');
    expect(a?.className).toBe('');
    expect(sizes.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false']);

    const side = host.querySelector('aside.font-side')!;
    expect(side.textContent).toContain('내 폰트 받기');
    expect(side.textContent).toContain('웹용');
    expect([...side.querySelectorAll('details > summary')].map((s) => s.firstElementChild?.textContent)).toEqual(['폰트 정보', '글씨 다듬기', '이 기기에 설치하기']);
  });

  it('TC#127 모든 견본 줄의 글자 표시가 내 글씨·빌린 글자·없는 글자 판정과 같다', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const pieces = new Map<string, Piece>([A, ...[...keysOf('가'), ...keysOf('오')].map((key) => ({ key, from: key, bitmap: new Uint8Array(256 * 256) }))].map((p) => [p.key, p]));
    expect(kindOf('고', pieces)).toBe('borrowed');
    show(pieces);
    await act(() => new Promise((r) => setTimeout(r, 10)));
    const input = host.querySelector('#preview-text') as HTMLInputElement;
    act(() => {
      input.value = '가고 오 나';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const summary = summarize(pieces);
    const expected = (ch: string) => {
      const kind = /\s/.test(ch) ? 'own' : summary.kindOf(ch);
      return kind === 'own' ? '' : `glyph-${kind}`;
    };
    const lines = [...host.querySelectorAll('.font-line .preview')];
    expect(lines.length).toBe(3);
    for (const line of lines) for (const span of line.querySelectorAll('span')) expect(span.className, span.textContent ?? '').toBe(expected(span.textContent ?? ''));
    expect([...lines[0].querySelectorAll('span')].map((e) => e.className)).toEqual(['', 'glyph-borrowed', '', '', '', 'glyph-missing']);
    expect(lines[1].querySelector('.glyph-missing')).not.toBeNull();
    expect(lines[2].querySelector('.glyph-missing')).not.toBeNull();
  });

  it('TC#127 한 기둥 배치는 첫 견본 줄을 48로 시작하고 받기 패널 묶음을 접는다', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    show(new Map([[A.key, A]]));
    await act(() => new Promise((r) => setTimeout(r, 10)));
    expect(host.querySelector('[aria-label="미리보기 크기"] [aria-pressed="true"]')?.textContent).toBe('48');
    expect((host.querySelector('.font-line .preview') as HTMLElement).style.fontSize).toBe('48px');
    expect([...host.querySelectorAll('.font-side details')].map((d) => (d as HTMLDetailsElement).open)).toEqual([false, false, false]);
  });
});

describe('폰트 받기 빈 상태', () => {
  it('TC#107 모은 글씨가 없으면 들어올 때·정보를 바꿀 때·다듬기를 바꿀 때 만들지 않는다', () => {
    show(new Map());
    change(host.querySelector('#font-name'), (e) => (e.value = '새 이름'));
    change(host.querySelector('#font-author'), (e) => (e.value = '지우'));
    change(host.querySelector('#adjust-strength'), (e) => (e.value = '70'));
    change(host.querySelector('input[type="checkbox"]'), (e) => (e.checked = !e.checked));
    expect(workers).toBe(0);
    expect(host.textContent).toContain('아직 모은 글씨가 없어요');
  });

  it('TC#107 모은 글씨가 있으면 들어올 때 한 번 만든다', () => {
    const piece: Piece = { key: 'a65', from: 'A', bitmap: new Uint8Array(256 * 256) };
    show(new Map([[piece.key, piece]]));
    expect(workers).toBe(1);
  });
});
