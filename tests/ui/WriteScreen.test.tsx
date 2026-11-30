// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cellsFromRound } from '../../src/draw/cells';
import { WriteScreen } from '../../src/ui/WriteScreen';

const host = document.createElement('div');
document.body.append(host);
const ctx = new Proxy({} as Record<string, unknown>, {
  get: (t, k) => (k in t ? t[k as string] : k === 'getImageData' || k === 'createImageData' ? () => ({ data: new Uint8ClampedArray(256 * 256 * 4) }) : () => undefined),
  set: (t, k, v) => ((t[k as string] = v), true),
});
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
});
afterEach(() => {
  act(() => render(null, host));
  vi.restoreAllMocks();
});

describe('쓰기 화면', () => {
  it('TC#122 원고지 칸 상태·칸 이동·진행 띠·다음 글자 문구', () => {
    const round = { sentences: ['오늘은 맑다'], chars: ['곰', '꿈'] };
    const cells = cellsFromRound(round);
    cells[0] = { ...cells[0], strokes: [[[10, 10], [200, 200]]] };
    const onIndex = vi.fn();
    act(() => render(<WriteScreen cells={cells} round={round} index={1} onIndex={onIndex} onChange={() => {}} onDone={() => {}} />, host));
    const sentence = [...host.querySelectorAll('.ms-sentence .ms-cell')];
    const extra = [...host.querySelectorAll('.ms-extra .ms-cell')];
    expect(sentence.length).toBe(5);
    expect(extra.length).toBe(2);
    expect(sentence[0].classList.contains('done')).toBe(true);
    expect(sentence[1].getAttribute('aria-current')).toBe('step');
    expect(sentence[2].classList.contains('todo')).toBe(true);
    act(() => (sentence[3] as HTMLButtonElement).click());
    expect(onIndex).toHaveBeenCalledWith(3);
    expect(host.querySelectorAll('.strip > span').length).toBe(cells.length);
    const primary = host.querySelector('.write-go') as HTMLButtonElement;
    expect(primary.textContent?.startsWith('다음 글자 · 은')).toBe(true);
  });
});
