import { adjustPieces, type Adjust } from '../adjust/stroke';
import type { Piece } from '../jamo/split';
import { buildFont, toWoff2, type FontMeta } from './build';

export interface BuildRequest {
  pieces: Piece[];
  meta: FontMeta;
  adjust: Adjust;
}

export type BuildMessage =
  | { type: 'otf'; otf: ArrayBuffer; ms: number }
  | { type: 'woff2'; woff2: Uint8Array; ms: number }
  | { type: 'error'; message: string };

const post = (msg: BuildMessage, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(msg, transfer);

self.onmessage = async (e: MessageEvent<BuildRequest>) => {
  try {
    const t0 = performance.now();
    const pieces = adjustPieces(new Map(e.data.pieces.map((p) => [p.key, p])), e.data.adjust);
    const otf = buildFont(pieces, e.data.meta);
    post({ type: 'otf', otf: otf.slice(0), ms: performance.now() - t0 });
    const t1 = performance.now();
    const woff2 = await toWoff2(otf);
    post({ type: 'woff2', woff2, ms: performance.now() - t1 }, [woff2.buffer]);
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
