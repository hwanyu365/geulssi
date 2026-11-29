import type { Stroke } from '../../src/draw/cells';
import { rasterize } from '../../src/draw/raster';
import type { Piece } from '../../src/jamo/split';

export function piece(key: string, strokes: Stroke[], from = '가'): Piece {
  return { key, from, bitmap: rasterize(strokes) };
}

export const LINE: Stroke[] = [[[40, 100], [100, 100]]];
export const TALL: Stroke[] = [[[150, 30], [150, 200]]];
