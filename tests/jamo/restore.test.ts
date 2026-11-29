import { describe, expect, it } from 'vitest';
import { rasterize } from '../../src/draw/raster';
import { piecesOf, reviewCell } from '../../src/jamo/split';

describe('되살린 칸 자모 분리', () => {
  it('TC#77 비트맵 칸은 덩어리 단위로, 새 획을 더하면 합쳐 나눈다', () => {
    const giyeok = rasterize([[[40, 60], [120, 60], [120, 190]]]);
    const a = rasterize([[[170, 30], [170, 226]], [[170, 128], [210, 128]]]);
    const both = giyeok.map((v, i) => v | a[i]);

    const restored = reviewCell({ syllable: '가', strokes: [], bitmap: both })!;
    expect(restored.masks).toHaveLength(2);
    expect(restored.roles).toEqual(['cho', 'jung']);
    expect(piecesOf(restored)[0].bitmap).toEqual(giyeok);

    const added = reviewCell({ syllable: '가', strokes: [[[170, 30], [170, 226]], [[170, 128], [210, 128]]], bitmap: giyeok })!;
    expect(added.masks).toHaveLength(2);
    expect(piecesOf(added).map((p) => p.bitmap)).toEqual([giyeok, a]);

    expect(reviewCell({ syllable: '가', strokes: [], bitmap: new Uint8Array(256 * 256) })).toBeNull();
  });
});
