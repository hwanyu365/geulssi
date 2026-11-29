import { describe, expect, it } from 'vitest';
import { IDLE, progress } from '../../src/font/progress';

describe('폰트 만들기 진행 상태', () => {
  it('TC#57 결과는 도착 순서와 무관하게 남고, 실패하면 오류와 함께 풀린다', () => {
    const started = progress(IDLE, { type: 'start', family: 'a 1회차' });
    expect(started.busy).toBe(true);

    const woffFirst = progress(started, { type: 'woff2', url: 'blob:w', ms: 5 });
    expect(woffFirst.busy).toBe(true);
    const both = progress(woffFirst, { type: 'otf', url: 'blob:o', ms: 9 });
    expect(both).toMatchObject({ busy: false, otfUrl: 'blob:o', woff2Url: 'blob:w', family: 'a 1회차' });

    const otfFirst = progress(progress(started, { type: 'otf', url: 'blob:o', ms: 9 }), { type: 'woff2', url: 'blob:w', ms: 5 });
    expect(otfFirst).toMatchObject({ busy: false, otfUrl: 'blob:o', woff2Url: 'blob:w' });

    const failed = progress(started, { type: 'error', message: 'x' });
    expect(failed).toMatchObject({ busy: false, error: 'x' });

    const previewFailed = progress(both, { type: 'previewError' });
    expect(previewFailed).toMatchObject({ busy: false, otfUrl: 'blob:o', woff2Url: 'blob:w', previewFailed: true });

    expect(progress(both, { type: 'start', family: 'b 1회차' })).toEqual({ ...IDLE, busy: true, family: 'b 1회차' });
  });
});
