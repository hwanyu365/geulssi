import type { Stroke } from '../../src/draw/cells';
import { rasterize } from '../../src/draw/raster';
import { homography, project, type Homography, type Pt } from '../../src/paper/homography';
import type { Gray } from '../../src/paper/image';
import { FIDUCIALS, PAGE, PAGE_CODE, pageBits, type PaperCell } from '../../src/paper/layout';

export const PX_PER_MM = 4;

function fillRect(g: Gray, x: number, y: number, w: number, h: number, v: number) {
  const x0 = Math.round(x * PX_PER_MM);
  const y0 = Math.round(y * PX_PER_MM);
  const x1 = Math.round((x + w) * PX_PER_MM);
  const y1 = Math.round((y + h) * PX_PER_MM);
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) g.data[yy * g.w + xx] = v;
}

export function renderPage(cells: PaperCell[], page: number, ink: Map<number, Stroke[]>, hideFiducial = -1): Gray {
  const g: Gray = { w: PAGE.w * PX_PER_MM, h: PAGE.h * PX_PER_MM, data: new Uint8Array(PAGE.w * PX_PER_MM * PAGE.h * PX_PER_MM).fill(255) };
  FIDUCIALS.forEach((f, i) => {
    if (i === hideFiducial) return;
    fillRect(g, f.cx - f.size / 2, f.cy - f.size / 2, f.size, f.size, 0);
    if (f.hollow) fillRect(g, f.cx - 1.5, f.cy - 1.5, 3, 3, 255);
  });
  pageBits(page).forEach((on, b) => {
    const x = PAGE_CODE.x0 + b * (PAGE_CODE.size + PAGE_CODE.gap);
    fillRect(g, x, PAGE_CODE.y, PAGE_CODE.size, PAGE_CODE.size, on ? 0 : 255);
    if (!on) {
      fillRect(g, x, PAGE_CODE.y, PAGE_CODE.size, 0.3, 0);
      fillRect(g, x, PAGE_CODE.y + PAGE_CODE.size - 0.3, PAGE_CODE.size, 0.3, 0);
    }
  });
  cells.forEach((c, i) => {
    const [x, y, w, h] = c.box;
    fillRect(g, x, y, w, 0.25, 185);
    fillRect(g, x, y + h - 0.25, w, 0.25, 185);
    fillRect(g, x, y, 0.25, h, 185);
    fillRect(g, x + w - 0.25, y, 0.25, h, 185);
    fillRect(g, x, y + h / 2, w, 0.15, 226);
    fillRect(g, x + w / 2, y, 0.15, h, 226);
    const strokes = ink.get(i);
    if (!strokes) return;
    const bm = rasterize(strokes, 14);
    for (let py = 0; py < Math.round(h * PX_PER_MM); py++) {
      for (let px = 0; px < Math.round(w * PX_PER_MM); px++) {
        const cx = Math.floor((px / (w * PX_PER_MM)) * 256);
        const cy = Math.floor((py / (h * PX_PER_MM)) * 256);
        if (bm[cy * 256 + cx]) g.data[(Math.round(y * PX_PER_MM) + py) * g.w + Math.round(x * PX_PER_MM) + px] = 30;
      }
    }
  });
  return g;
}

/** 종이 네 귀퉁이를 사진의 네 점으로 옮기는 원근으로 사진을 만든다. */
export function photograph(page: Gray, corners: [Pt, Pt, Pt, Pt], size: [number, number], background = 60): { photo: Gray; pageToPhoto: Homography } {
  const mm: [Pt, Pt, Pt, Pt] = [
    [0, 0],
    [PAGE.w, 0],
    [PAGE.w, PAGE.h],
    [0, PAGE.h],
  ];
  const pageToPhoto = homography(mm, corners);
  const photoToPage = homography(corners, mm);
  const [w, h] = size;
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [mx, my] = project(photoToPage, x + 0.5, y + 0.5);
      const px = Math.floor(mx * PX_PER_MM);
      const py = Math.floor(my * PX_PER_MM);
      data[y * w + x] = px >= 0 && py >= 0 && px < page.w && py < page.h ? page.data[py * page.w + px] : background;
    }
  }
  return { photo: { w, h, data }, pageToPhoto };
}

export const darken = (g: Gray, f: number): Gray => ({ ...g, data: g.data.map((v) => Math.round(v * f)) });

export const TILTED: [Pt, Pt, Pt, Pt] = [
  [100, 80],
  [900, 140],
  [950, 1330],
  [60, 1290],
];

export const UPSIDE_DOWN: [Pt, Pt, Pt, Pt] = [
  [930, 1320],
  [110, 1280],
  [70, 90],
  [920, 60],
];
