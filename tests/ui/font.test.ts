import { describe, expect, it } from 'vitest';
import { IDLE, progress } from '../../src/font/progress';
import { downloadButtons, lowCoverage } from '../../src/ui/view';

describe('폰트 받기 화면 값', () => {
  it('TC#91 받기 버튼 상태', () => {
    const started = progress(IDLE, { type: 'start', family: 'a 1회차' });
    expect(downloadButtons(started)).toEqual({ otf: { label: '만드는 중…', href: null }, web: { label: '웹용 파일 준비 중', href: null } });
    const otf = progress(started, { type: 'otf', url: 'blob:o', ms: 1 });
    expect(downloadButtons(otf)).toEqual({ otf: { label: '내 폰트 받기', href: 'blob:o' }, web: { label: '웹용 파일 준비 중', href: null } });
    const both = progress(otf, { type: 'woff2', url: 'blob:w', ms: 1 });
    expect(downloadButtons(both)).toEqual({ otf: { label: '내 폰트 받기', href: 'blob:o' }, web: { label: '웹용 받기', href: 'blob:w' } });
    const failed = progress(started, { type: 'error', message: 'x' });
    expect(downloadButtons(failed).otf).toEqual({ label: '내 폰트 받기', href: null });
  });

  it('TC#92 낮은 완성도 안내', () => {
    expect(lowCoverage(49.9)).toBe(true);
    expect(lowCoverage(50)).toBe(false);
    expect(lowCoverage(0)).toBe(true);
  });
});
