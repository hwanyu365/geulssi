import { CELL_SIZE } from '../draw/raster';

export type Loop = [number, number][];

const SIMPLIFY_EPS = 0.9;
const MIN_LOOP_POINTS = 10;

function simplify(pts: Loop): Loop {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    const [x1, y1] = pts[s];
    const [x2, y2] = pts[e];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    let max = 0;
    let at = -1;
    for (let i = s + 1; i < e; i++) {
      const d = Math.abs((y2 - y1) * pts[i][0] - (x2 - x1) * pts[i][1] + x2 * y1 - y2 * x1) / len;
      if (d > max) {
        max = d;
        at = i;
      }
    }
    if (max > SIMPLIFY_EPS) {
      keep[at] = 1;
      stack.push([s, at], [at, e]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

export function loopArea(loop: Loop): number {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const [x1, y1] = loop[i];
    const [x2, y2] = loop[(i + 1) % loop.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

function inside(p: [number, number], loop: Loop): boolean {
  let c = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i];
    const [xj, yj] = loop[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// 다른 윤곽 안에 몇 겹 들어 있는지로 바깥/구멍을 가르고, 구멍은 바깥과 반대 방향으로 돌린다.
function fixWinding(loops: Loop[]): Loop[] {
  return loops.map((loop, i) => {
    const probe: [number, number] = [loop[0][0] + 0.3, loop[0][1] + 0.3];
    const depth = loops.filter((other, k) => k !== i && inside(probe, other)).length;
    const want = depth % 2 ? -1 : 1;
    return Math.sign(loopArea(loop)) === want ? loop : [...loop].reverse();
  });
}

export function traceBitmap(bitmap: Uint8Array, size = CELL_SIZE): Loop[] {
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && bitmap[y * size + x] === 1;
  const seen = new Set<number>();
  const loops: Loop[] = [];
  for (let y = 0; y <= size; y++) {
    for (let x = 0; x <= size; x++) {
      if (seen.has(y * (size + 1) + x)) continue;
      const topEdge = on(x, y) && !on(x, y - 1);
      const holeEdge = !on(x, y) && on(x, y - 1);
      if (!topEdge && !holeEdge) continue;
      const pts: Loop = [];
      let cx = x;
      let cy = y;
      let dir = topEdge ? 0 : 2;
      let guard = 0;
      do {
        seen.add(cy * (size + 1) + cx);
        pts.push([cx, cy]);
        const a = on(cx - 1, cy - 1);
        const b = on(cx, cy - 1);
        const c = on(cx, cy);
        const e = on(cx - 1, cy);
        for (const nd of [(dir + 3) % 4, dir, (dir + 1) % 4, (dir + 2) % 4]) {
          const ok = nd === 0 ? c && !b : nd === 1 ? e && !c : nd === 2 ? a && !e : b && !a;
          if (ok) {
            dir = nd;
            break;
          }
        }
        if (dir === 0) cx++;
        else if (dir === 1) cy++;
        else if (dir === 2) cx--;
        else cy--;
      } while ((cx !== x || cy !== y) && ++guard < 4 * size * size);
      if (pts.length > MIN_LOOP_POINTS) loops.push(simplify(pts));
    }
  }
  return fixWinding(loops);
}
