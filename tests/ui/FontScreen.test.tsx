// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FontScreen } from '../../src/ui/FontScreen';
import type { Piece } from '../../src/jamo/split';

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
