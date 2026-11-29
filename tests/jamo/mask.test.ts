import { describe, expect, it } from 'vitest';
import { rasterize } from '../../src/draw/raster';
import { keysOf } from '../../src/hangul/jamo';
import { piecesOf, reviewBitmap } from '../../src/jamo/split';

describe('사진 글씨 자모 분리', () => {
  it('TC#61 이어진 잉크 덩어리 단위로 역할에 배정되고 조각은 덩어리 픽셀을 담는다', () => {
    const giyeok = rasterize([[[40, 60], [120, 60], [120, 190]]]);
    const a = rasterize([
      [[170, 30], [170, 226]],
      [[170, 128], [210, 128]],
    ]);
    const bitmap = giyeok.map((v, i) => v | a[i]);
    const review = reviewBitmap('가', bitmap)!;
    expect(review.roles).toEqual(['cho', 'jung']);
    expect(review.needsCheck).toBe(false);
    const pieces = piecesOf(review);
    expect(pieces.map((p) => p.key)).toEqual(keysOf('가'));
    expect(pieces[0].bitmap).toEqual(giyeok);
    expect(pieces[1].bitmap).toEqual(a);

    expect(reviewBitmap('가', new Uint8Array(256 * 256))).toBeNull();
  });
});
