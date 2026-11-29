import { describe, expect, it } from 'vitest';
import { project } from '../../src/paper/homography';
import { processPhoto, type PhotoResult } from '../../src/paper/detect';
import { layoutRound } from '../../src/paper/layout';
import { placePhoto } from '../../src/paper/slots';
import { TILTED, UPSIDE_DOWN, darken, photograph, renderPage } from './synth';

const LAYOUT = layoutRound({ sentences: [], chars: Array(130).fill('가') });
const BAR = [[[40, 128], [216, 128]]] as [number, number][][];
const shoot = (page: number, corners = TILTED, hide = -1) =>
  photograph(renderPage(LAYOUT.pages[page - 1], page, new Map([[0, BAR]]), hide), corners, [1000, 1400]);
const ok = (r: PhotoResult) => {
  if (!r.ok) throw new Error(r.reason);
  return r;
};

describe('사진에서 종이 찾기', () => {
  it('TC#9 원근이 틀어지거나 뒤집힌 사진에서 칸 위치를 1mm 이내로 찾는다', () => {
    for (const corners of [TILTED, UPSIDE_DOWN]) {
      const { photo, pageToPhoto } = shoot(1, corners);
      const r = ok(processPhoto(photo, LAYOUT.pages));
      expect(r.page).toBe(1);
      const pxPerMm = 800 / 210;
      for (const c of LAYOUT.pages[0]) {
        const [x, y, w, h] = c.box;
        for (const [mx, my] of [[x, y], [x + w, y + h]]) {
          const [tx, ty] = project(pageToPhoto, mx, my);
          const [dx, dy] = project(r.pageToPhoto, mx, my);
          expect(Math.hypot(tx - dx, ty - dy) / pxPerMm).toBeLessThan(1);
        }
      }
    }
  });

  it('TC#10 모서리 표시 하나가 가려지면 처리하지 않고 모서리 오류로 안내한다', () => {
    const r = processPhoto(shoot(1, TILTED, 2).photo, LAYOUT.pages);
    expect(r).toEqual({ ok: false, reason: 'corners' });
  });

  it('TC#52 어두워 밝기 차이가 작으면 다시 찍기, 정상이면 통과', () => {
    const { photo } = shoot(1);
    expect(processPhoto(darken(photo, 0.22), LAYOUT.pages)).toEqual({ ok: false, reason: 'unclear' });
    expect(processPhoto(photo, LAYOUT.pages).ok).toBe(true);
  });

  it('TC#11 빈 칸은 안 씀, 선·안내선은 잉크가 아니고 쓴 칸의 잉크 위치가 맞는다', () => {
    const r = ok(processPhoto(shoot(1).photo, LAYOUT.pages));
    expect(r.cells).toHaveLength(LAYOUT.pages[0].length);
    const [written, ...rest] = r.cells;
    expect(rest.every((c) => c.bitmap === null)).toBe(true);
    const bm = written.bitmap!;
    const at = (x: number, y: number) => bm[y * 256 + x];
    expect(at(128, 128)).toBe(1);
    expect(at(128, 40)).toBe(0);
    expect(at(128, 220)).toBe(0);
  });
});

describe('사진 여러 장', () => {
  it('TC#7 순서를 섞어 올린 사진이 쪽 번호대로 배정된다', () => {
    const second = ok(processPhoto(shoot(2).photo, LAYOUT.pages));
    const first = ok(processPhoto(shoot(1, UPSIDE_DOWN).photo, LAYOUT.pages));
    expect(second.page).toBe(2);
    expect(first.page).toBe(1);
    let slots = placePhoto({}, second).slots;
    slots = placePhoto(slots, first).slots;
    expect(Object.keys(slots).map(Number).sort()).toEqual([1, 2]);
    expect(slots[2]).toBe(second);

    const other = photograph(renderPage(LAYOUT.pages[0], 3, new Map()), TILTED, [1000, 1400]).photo;
    expect(processPhoto(other, LAYOUT.pages)).toEqual({ ok: false, reason: 'page' });
  });

  it('TC#8 같은 쪽을 두 번 올리면 교체를 묻고, 고른 대로 반영된다', () => {
    const a = ok(processPhoto(shoot(1).photo, LAYOUT.pages));
    const b = ok(processPhoto(shoot(1, UPSIDE_DOWN).photo, LAYOUT.pages));
    const start = placePhoto({}, a).slots;
    const asked = placePhoto(start, b);
    expect(asked).toEqual({ slots: start, duplicate: 1 });
    expect(placePhoto(start, b, true).slots[1]).toBe(b);
    expect(placePhoto(start, b, false).slots[1]).toBe(a);
  });
});
