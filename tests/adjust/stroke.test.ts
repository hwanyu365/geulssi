import { describe, expect, it } from 'vitest';
import { adjustBitmap, adjustPieces, deltaFor, strokeWidth } from '../../src/adjust/stroke';
import { rasterize } from '../../src/draw/raster';
import type { Piece } from '../../src/jamo/split';

const line = (key: string, width: number): Piece => ({ key, from: '가', bitmap: rasterize([[[40, 128], [216, 128]]], width) });
const widths = (m: Map<string, Piece>) => [...m.values()].map((p) => strokeWidth(p.bitmap));

describe('획 굵기 맞추기', () => {
  it('TC#34 보정하면 굵기 범위가 좁아지고 중앙값 쪽으로 움직인다', () => {
    const pieces = new Map([line('c0.0', 6), line('c1.0', 10), line('c2.0', 14), line('c3.0', 18)].map((p) => [p.key, p]));
    const before = widths(pieces);
    expect(before[0]).toBeGreaterThan(5);
    expect(before[0]).toBeLessThan(8);
    const after = widths(adjustPieces(pieces, { strength: 100, stroke: true }));
    const range = (ws: number[]) => Math.max(...ws) - Math.min(...ws);
    expect(range(after)).toBeLessThan(range(before) - 4);
    expect(after[0]).toBeGreaterThan(before[0]);
    expect(after[3]).toBeLessThan(before[3]);
  });

  it('TC#35 한 조각의 굵기 변화는 ±3 을 넘지 않고, 잉크가 모두 사라지면 원본을 쓴다', () => {
    expect(deltaFor(4, 20, 100)).toBe(3);
    expect(deltaFor(20, 4, 100)).toBe(-3);
    expect(deltaFor(10, 12, 50)).toBe(1);
    const thin = line('c0.0', 6).bitmap;
    const grown = adjustBitmap(thin, 3);
    expect(strokeWidth(grown) - strokeWidth(thin)).toBeGreaterThan(2);
    expect(strokeWidth(grown) - strokeWidth(thin)).toBeLessThanOrEqual(3.5);
    const hair = rasterize([[[40, 128], [216, 128]]], 1);
    expect(adjustBitmap(hair, -3)).toBe(hair);
  });

  it('TC#37 강도 0 이나 끔은 원본과 같다', () => {
    const pieces = new Map([line('c0.0', 6), line('c1.0', 18)].map((p) => [p.key, p]));
    for (const a of [{ strength: 0, stroke: true }, { strength: 100, stroke: false }]) {
      const out = adjustPieces(pieces, a);
      for (const [k, p] of out) expect(p.bitmap).toEqual(pieces.get(k)!.bitmap);
    }
  });

  it('TC#39 보정을 해도 원본 조각 비트맵이 바뀌지 않는다', () => {
    const pieces = new Map([line('c0.0', 6), line('c1.0', 18)].map((p) => [p.key, p]));
    const copies = new Map([...pieces].map(([k, p]) => [k, p.bitmap.slice()]));
    adjustPieces(pieces, { strength: 100, stroke: true });
    for (const [k, p] of pieces) expect(p.bitmap).toEqual(copies.get(k));
  });
});
