import { CELL_SIZE } from '../draw/raster';
import { homography, project, type Homography, type Pt } from './homography';
import { components, otsu, shrink, type Blob, type Gray } from './image';
import { FIDUCIALS, PAGE_CODE, type PaperCell } from './layout';

export const MAX_SIDE = 2000;
export const MIN_CONTRAST = 60;
const MARK_MIN_SIDE = 0.008;
const INSET = 1;
const MIN_INK = 0.003;
const MIN_SPECK = 6;

export interface PaperCellResult {
  syllable: string;
  bitmap: Uint8Array | null;
}

export type PhotoResult =
  | { ok: true; page: number; pageToPhoto: Homography; cells: PaperCellResult[] }
  | { ok: false; reason: 'unclear' | 'corners' | 'page' };

interface Mark {
  center: Pt;
  hollow: boolean;
}

function marksOf(blobs: Blob[], dark: Uint8Array, g: Gray): Mark[] {
  const minSide = Math.max(g.w, g.h) * MARK_MIN_SIDE;
  const out: Mark[] = [];
  for (const b of blobs) {
    const [x0, y0, x1, y1] = b.box;
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    const ratio = bw / bh;
    if (ratio < 0.6 || ratio > 1.6 || Math.max(bw, bh) < minSide) continue;
    if (b.pixels.length < 0.7 * bw * bh) continue;
    let sx = 0;
    let sy = 0;
    for (const p of b.pixels) {
      sx += p % g.w;
      sy += Math.floor(p / g.w);
    }
    const cx = Math.round((x0 + x1) / 2);
    const cy = Math.round((y0 + y1) / 2);
    out.push({ center: [sx / b.pixels.length, sy / b.pixels.length], hollow: !dark[cy * g.w + cx] });
  }
  return out;
}

function findCorners(marks: Mark[], g: Gray): Pt[] | null {
  const corners: Pt[] = [
    [0, 0],
    [g.w, 0],
    [g.w, g.h],
    [0, g.h],
  ];
  const chosen = new Set<Mark>();
  for (const [x, y] of corners) {
    let best: Mark | null = null;
    let bestD = Infinity;
    for (const m of marks) {
      const d = Math.hypot(m.center[0] - x, m.center[1] - y);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    if (!best || chosen.has(best)) return null;
    chosen.add(best);
  }
  const four = [...chosen];
  const hollow = four.filter((m) => m.hollow);
  if (hollow.length !== 1) return null;
  const mx = four.reduce((s, m) => s + m.center[0], 0) / 4;
  const my = four.reduce((s, m) => s + m.center[1], 0) / 4;
  const angle = (m: Mark) => Math.atan2(m.center[1] - my, m.center[0] - mx);
  const a0 = angle(hollow[0]);
  const turn = (m: Mark) => (angle(m) - a0 + 4 * Math.PI) % (2 * Math.PI);
  return four.sort((a, b) => turn(a) - turn(b)).map((m) => m.center);
}

function darkAt(g: Gray, H: Homography, threshold: number, x: number, y: number): boolean {
  const [px, py] = project(H, x, y);
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  if (ix < 0 || iy < 0 || ix >= g.w || iy >= g.h) return false;
  return g.data[iy * g.w + ix] <= threshold;
}

function readPage(g: Gray, H: Homography, threshold: number): number {
  let page = 0;
  for (let b = 0; b < 3; b++) {
    const cx = PAGE_CODE.x0 + b * (PAGE_CODE.size + PAGE_CODE.gap) + PAGE_CODE.size / 2;
    const cy = PAGE_CODE.y + PAGE_CODE.size / 2;
    let dark = 0;
    const n = 9;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (darkAt(g, H, threshold, cx - 1 + (2 * (i + 0.5)) / n, cy - 1 + (2 * (j + 0.5)) / n)) dark++;
    if (dark > (n * n) / 2) page |= 1 << b;
  }
  return page;
}

function sampleCell(g: Gray, H: Homography, threshold: number, cell: PaperCell): Uint8Array | null {
  const [x, y, w, h] = cell.box;
  const inner: [number, number, number, number] = [x + INSET, y + INSET, w - 2 * INSET, h - 2 * INSET];
  const N = CELL_SIZE;
  const bm = new Uint8Array(N * N);
  for (let v = 0; v < N; v++) {
    for (let u = 0; u < N; u++) {
      if (darkAt(g, H, threshold, inner[0] + ((u + 0.5) / N) * inner[2], inner[1] + ((v + 0.5) / N) * inner[3])) bm[v * N + u] = 1;
    }
  }
  for (const b of components(bm, N, N)) if (b.pixels.length < MIN_SPECK) for (const p of b.pixels) bm[p] = 0;
  let ink = 0;
  for (const v of bm) ink += v;
  return ink < MIN_INK * N * N ? null : bm;
}

/** 쓰기 종이 사진 한 장에서 쪽 번호와 칸마다 글씨를 찾는다. */
export function processPhoto(photo: Gray, pages: readonly PaperCell[][]): PhotoResult {
  const g = shrink(photo, MAX_SIDE);
  const { threshold, contrast } = otsu(g);
  if (contrast < MIN_CONTRAST) return { ok: false, reason: 'unclear' };
  const dark = g.data.map((v) => (v <= threshold ? 1 : 0));
  const corners = findCorners(marksOf(components(dark, g.w, g.h), dark, g), g);
  if (!corners) return { ok: false, reason: 'corners' };
  const scale = photo.w / g.w;
  const H = homography(
    FIDUCIALS.map((f) => [f.cx, f.cy] as Pt),
    corners,
  );
  const page = readPage(g, H, threshold);
  const cells = pages[page - 1];
  if (!cells) return { ok: false, reason: 'page' };
  const pageToPhoto = scale === 1 ? H : homography(
    FIDUCIALS.map((f) => [f.cx, f.cy] as Pt),
    corners.map(([x, y]) => [x * scale, y * scale] as Pt),
  );
  return {
    ok: true,
    page,
    pageToPhoto,
    cells: cells.map((c) => ({ syllable: c.syllable, bitmap: c.syllable === ' ' ? null : sampleCell(g, H, threshold, c) })),
  };
}
