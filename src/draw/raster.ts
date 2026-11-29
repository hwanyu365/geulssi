import type { Stroke } from './cells';

export const CELL_SIZE = 256;
export const STROKE_WIDTH = 10;

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function rasterize(strokes: readonly Stroke[], width = STROKE_WIDTH): Uint8Array {
  const out = new Uint8Array(CELL_SIZE * CELL_SIZE);
  const r = width / 2;
  for (const stroke of strokes) {
    const segs = stroke.length === 1 ? [[stroke[0], stroke[0]]] : stroke.slice(1).map((p, i) => [stroke[i], p]);
    for (const [[ax, ay], [bx, by]] of segs) {
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r));
      const x1 = Math.min(CELL_SIZE - 1, Math.ceil(Math.max(ax, bx) + r));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r));
      const y1 = Math.min(CELL_SIZE - 1, Math.ceil(Math.max(ay, by) + r));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (distToSegment(x, y, ax, ay, bx, by) <= r) out[y * CELL_SIZE + x] = 1;
        }
      }
    }
  }
  return out;
}
