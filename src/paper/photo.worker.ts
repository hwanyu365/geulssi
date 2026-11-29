import { MAX_SIDE, processPhoto, type PhotoResult } from './detect';
import { toGray } from './image';
import type { PaperCell } from './layout';

export interface PhotoRequest {
  id: number;
  file: Blob;
  pages: PaperCell[][];
}

export type PhotoMessage = { id: number; result: PhotoResult; ms: number } | { id: number; error: string };

self.onmessage = async (e: MessageEvent<PhotoRequest>) => {
  const { id, file, pages } = e.data;
  try {
    const t0 = performance.now();
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const ctx = new OffscreenCanvas(w, h).getContext('2d')!;
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const result = processPhoto(toGray(ctx.getImageData(0, 0, w, h).data, w, h), pages);
    (self as unknown as Worker).postMessage({ id, result, ms: performance.now() - t0 } satisfies PhotoMessage);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: err instanceof Error ? err.message : String(err) } satisfies PhotoMessage);
  }
};
