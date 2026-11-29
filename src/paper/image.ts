export interface Gray {
  w: number;
  h: number;
  data: Uint8Array;
}

export interface Blob {
  pixels: number[];
  box: [number, number, number, number];
}

/** 8방향으로 이어진 켜진 픽셀 덩어리. box 는 [x0, y0, x1, y1] (끝 포함). */
export function components(on: Uint8Array, w: number, h: number): Blob[] {
  const seen = new Uint8Array(w * h);
  const out: Blob[] = [];
  const stack: number[] = [];
  for (let start = 0; start < on.length; start++) {
    if (!on[start] || seen[start]) continue;
    seen[start] = 1;
    stack.push(start);
    const pixels: number[] = [];
    let x0 = w;
    let y0 = h;
    let x1 = 0;
    let y1 = 0;
    while (stack.length) {
      const p = stack.pop()!;
      pixels.push(p);
      const x = p % w;
      const y = (p - x) / w;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const q = ny * w + nx;
          if (on[q] && !seen[q]) {
            seen[q] = 1;
            stack.push(q);
          }
        }
      }
    }
    out.push({ pixels, box: [x0, y0, x1, y1] });
  }
  return out;
}

export function otsu(g: Gray): { threshold: number; contrast: number } {
  const hist = new Array<number>(256).fill(0);
  for (const v of g.data) hist[v]++;
  const total = g.data.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * hist[i];
  let best = -1;
  let threshold = 0;
  let contrast = 0;
  let n0 = 0;
  let sum0 = 0;
  for (let t = 0; t < 256; t++) {
    n0 += hist[t];
    sum0 += t * hist[t];
    const n1 = total - n0;
    if (!n0 || !n1) continue;
    const m0 = sum0 / n0;
    const m1 = (sumAll - sum0) / n1;
    const between = n0 * n1 * (m0 - m1) ** 2;
    if (between > best) {
      best = between;
      threshold = t;
      contrast = m1 - m0;
    }
  }
  return { threshold, contrast };
}

/** 긴 변이 max 를 넘으면 칸 평균으로 줄인다. */
export function shrink(g: Gray, max: number): Gray {
  const scale = Math.max(g.w, g.h) / max;
  if (scale <= 1) return g;
  const w = Math.floor(g.w / scale);
  const h = Math.floor(g.h / scale);
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy0 = Math.floor(y * scale);
    const sy1 = Math.max(sy0 + 1, Math.floor((y + 1) * scale));
    for (let x = 0; x < w; x++) {
      const sx0 = Math.floor(x * scale);
      const sx1 = Math.max(sx0 + 1, Math.floor((x + 1) * scale));
      let sum = 0;
      for (let yy = sy0; yy < sy1; yy++) for (let xx = sx0; xx < sx1; xx++) sum += g.data[yy * g.w + xx];
      data[y * w + x] = Math.round(sum / ((sy1 - sy0) * (sx1 - sx0)));
    }
  }
  return { w, h, data };
}

export function toGray(rgba: Uint8ClampedArray, w: number, h: number): Gray {
  const data = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) data[i] = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
  return { w, h, data };
}
