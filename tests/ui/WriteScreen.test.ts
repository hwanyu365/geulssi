import { afterEach, describe, expect, it, vi } from 'vitest';
import { canvasColors } from '../../src/ui/skin';
import { BASELINE, X_HEIGHT } from '../../src/latin/ascii';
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

function recordingCanvas() {
  const strokes: { style: unknown; ys: number[] }[] = [];
  let ys: number[] = [];
  const state: Record<string, unknown> = {};
  const ctx = new Proxy(state, {
    get: (t, k) => {
      if (k === 'beginPath') return () => (ys = []);
      if (k === 'moveTo' || k === 'lineTo') return (_x: number, y: number) => ys.push(y);
      if (k === 'stroke') return () => strokes.push({ style: t.strokeStyle, ys: [...ys] });
      return k in t ? t[k as string] : () => undefined;
    },
    set: (t, k, v) => ((t[k as string] = v), true),
  });
  return { canvas: { getContext: () => ctx } as unknown as HTMLCanvasElement, strokes };
}

describe('영문 칸 안내선', () => {
  it('TC#110 영문 칸은 소문자 높이를 안내선 색으로, 기준선을 기준선 색으로 긋고 십자선은 긋지 않는다', () => {
    const colors = { ...canvasColors(() => ''), guide: '#111111', base: '#222222' };
    const latin = recordingCanvas();
    drawCell(latin.canvas, { syllable: 'g', strokes: [] }, colors);
    expect(latin.strokes).toEqual([
      { style: '#111111', ys: [X_HEIGHT, X_HEIGHT] },
      { style: '#222222', ys: [BASELINE, BASELINE] },
    ]);

    const hangul = recordingCanvas();
    drawCell(hangul.canvas, { syllable: '가', strokes: [] }, colors);
    expect(hangul.strokes).toHaveLength(1);
    expect(hangul.strokes[0].style).toBe('#111111');
    expect(hangul.strokes[0].ys).not.toContain(BASELINE);
  });
});
