import { describe, expect, it } from 'vitest';
import lock from '../package-lock.json';

const ALLOWED = /^(MIT|Apache-2\.0|BSD-[23]-Clause|MPL-2\.0|Unlicense)$/;
const FONT_ONLY = new Set(['node_modules/pretendard']);

describe('의존성 라이선스', () => {
  it('TC#25 실행 의존성의 라이선스가 허용 목록 안에 있고 OFL-1.1 은 글꼴 파일 패키지에만 있다', () => {
    const packages = lock.packages as Record<string, { dev?: boolean; license?: string }>;
    const runtime = Object.entries(packages).filter(([path, p]) => path !== '' && !p.dev);
    expect(runtime.length).toBeGreaterThan(0);
    for (const [path, p] of runtime) expect([path, p.license]).toEqual([path, expect.stringMatching(FONT_ONLY.has(path) ? /^OFL-1\.1$/ : ALLOWED)]);
    expect(runtime.map(([path]) => path)).toContain('node_modules/pretendard');
  });
});
