import { describe, expect, it } from 'vitest';
import { adoptFace, release, type Resources } from '../../src/font/preview';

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
