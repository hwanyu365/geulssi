// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GUIDES } from '../../src/install/guide';
import { InstallScreen } from '../../src/ui/InstallScreen';

const host = document.createElement('div');
document.body.append(host);
afterEach(() => {
  act(() => render(null, host));
  vi.unstubAllGlobals();
});

describe('설치 방법 화면', () => {
  it('TC#128 제목·OTF 안내·운영체제 고르기·설치·제거 순서가 있고 설치 여부 확인 버튼은 없다', () => {
    vi.stubGlobal('queryLocalFonts', async () => []);
    act(() => render(<InstallScreen />, host));
    expect(host.querySelector('h1')?.textContent).toBe('설치 방법');
    expect(host.textContent).toContain('설치에는 .otf 파일을 쓰세요');
    const radios = [...host.querySelectorAll('input[type="radio"]')] as HTMLInputElement[];
    expect(radios.length).toBe(Object.keys(GUIDES).length);
    expect(radios.filter((r) => r.checked).length).toBe(1);
    const checked = radios.findIndex((r) => r.checked);
    const guide = GUIDES[Object.keys(GUIDES)[checked] as keyof typeof GUIDES];
    const lists = [...host.querySelectorAll('ol')].map((ol) => [...ol.querySelectorAll('li')].map((li) => li.textContent));
    expect(lists).toEqual([guide.install, guide.remove]);
    expect([...host.querySelectorAll('button')].some((b) => b.textContent === '설치 여부 확인')).toBe(false);
  });
});
