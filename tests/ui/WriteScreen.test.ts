import { afterEach, describe, expect, it, vi } from 'vitest';
import { canvasColors } from '../../src/ui/skin';
import { drawCell } from '../../src/ui/WriteScreen';

function fakeCanvas() {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(256 * 256 * 4) }) : () => undefined),
    set: (t, k, v) => ((t[k as string] = v), true),
  });
  return { canvas: { getContext: () => ctx } as unknown as HTMLCanvasElement, ctx };
}

afterEach(() => vi.unstubAllGlobals());

describe('쓰기 칸 그리기', () => {
  it('TC#103 그릴 때 스타일을 읽지 않고 받은 색으로만 그린다', () => {
    const styles = vi.fn(() => {
      throw new Error('getComputedStyle');
    });
    vi.stubGlobal('getComputedStyle', styles);
    const colors = { ...canvasColors(() => ''), ink: '#F2F4FA' };
    const { canvas, ctx } = fakeCanvas();
    drawCell(canvas, { syllable: '가', strokes: [[[10, 10], [20, 20]]] }, colors, [[30, 30], [40, 40]]);
    expect(styles).not.toHaveBeenCalled();
    expect(ctx.strokeStyle).toBe('#F2F4FA');
  });
});
