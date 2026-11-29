import { describe, expect, it } from 'vitest';
import { rasterize } from '../../src/draw/raster';
import { loopArea, traceBitmap } from '../../src/font/outline';

describe('윤곽 만들기', () => {
  it('TC#55 구멍이 있는 조각은 바깥과 구멍이 반대 방향으로 돈다', () => {
    const ring = Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2;
      return [128 + 60 * Math.cos(a), 128 + 60 * Math.sin(a)] as [number, number];
    });
    const loops = traceBitmap(rasterize([ring]));
    expect(loops).toHaveLength(2);
    const [a, b] = loops.map(loopArea);
    expect(Math.sign(a)).toBe(-Math.sign(b));

    const bar = traceBitmap(rasterize([[[40, 100], [100, 100]]]));
    expect(bar).toHaveLength(1);
    expect(bar[0].length).toBeLessThan(40);
  });
});
