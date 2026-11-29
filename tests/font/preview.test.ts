import { describe, expect, it } from 'vitest';
import { adoptFace, release, watchPreview, type Resources } from '../../src/font/preview';

class FakeWorker {
  terminated = false;
  terminate() {
    this.terminated = true;
  }
}

describe('미리보기 폰트 정리', () => {
  it('TC#66 다시 만들기 중 늦게 로드된 이전 빌드의 미리보기 폰트는 추가하지 않고, 폰트는 하나만 남는다', () => {
    const fonts = new Set<string>();
    const revoked: string[] = [];
    const r: Resources<FakeWorker, string> = { urls: [] };

    const first = new FakeWorker();
    r.worker = first;
    r.urls.push('blob:1');

    release(r, fonts, (u) => revoked.push(u));
    const second = new FakeWorker();
    r.worker = second;

    expect(adoptFace(r, first, 'face-1', fonts)).toBe(false);
    expect(adoptFace(r, second, 'face-2', fonts)).toBe(true);
    expect([...fonts]).toEqual(['face-2']);
    expect(first.terminated).toBe(true);
    expect(revoked).toEqual(['blob:1']);

    release(r, fonts, () => {});
    expect(fonts.size).toBe(0);
  });
});

describe('미리보기 폰트 로드 처리', () => {
  it('TC#66 이전 빌드의 로드 성공·실패는 현재 빌드에 반영되지 않는다', async () => {
    const fonts = new Set<string>();
    const r: Resources<FakeWorker, string> = { urls: [] };
    const old = new FakeWorker();
    r.worker = old;
    const events: string[] = [];
    const handlers = (tag: string) => ({ loaded: () => events.push(`${tag}:loaded`), failed: () => events.push(`${tag}:failed`) });

    const oldOk = watchPreview(r, old, 'face-old', async () => {}, fonts, handlers('old'));
    const oldFail = watchPreview(r, old, 'face-old2', () => Promise.reject(new Error('x')), fonts, handlers('old'));
    release(r, fonts, () => {});
    const cur = new FakeWorker();
    r.worker = cur;
    await Promise.all([oldOk, oldFail]);
    expect(events).toEqual([]);
    expect(fonts.size).toBe(0);

    await watchPreview(r, cur, 'face-new', () => Promise.reject(new Error('x')), fonts, handlers('cur'));
    await watchPreview(r, cur, 'face-new', async () => {}, fonts, handlers('cur'));
    expect(events).toEqual(['cur:failed', 'cur:loaded']);
    expect([...fonts]).toEqual(['face-new']);
  });
});
