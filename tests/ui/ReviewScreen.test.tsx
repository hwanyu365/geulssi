// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reviewCell, type Review } from '../../src/jamo/split';
import { ReviewScreen } from '../../src/ui/ReviewScreen';

const host = document.createElement('div');
document.body.append(host);

beforeEach(() => {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : k === 'createImageData' ? () => ({ data: new Uint8ClampedArray(256 * 256 * 4) }) : () => undefined),
    set: (t, k, v) => ((t[k as string] = v), true),
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
});
afterEach(() => {
  act(() => render(null, host));
  vi.restoreAllMocks();
});

describe('확인 화면 조각 묶음', () => {
  it('TC#109 영문 조각은 "영문·숫자" 묶음으로 보이고 화면이 멈추지 않는다', () => {
    const review = reviewCell({
      syllable: 'A',
      strokes: [
        [
          [60, 200],
          [128, 40],
          [196, 200],
        ],
      ],
    }) as Review;
    act(() => render(<ReviewScreen reviews={[review]} onChange={() => {}} onNext={() => {}} nextLabel="저장" />, host));
    expect([...host.querySelectorAll('.piece-name')].map((e) => e.textContent)).toEqual(['영문·숫자']);
    expect(host.querySelector('.piece')?.getAttribute('aria-label')).toBe('A에서 떼어 낸 조각 열기');
  });
});
