// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppHeader } from '../../src/ui/AppHeader';

const host = document.createElement('div');
document.body.append(host);
afterEach(() => act(() => render(null, host)));

const show = (over: Partial<Parameters<typeof AppHeader>[0]> = {}) => {
  const props = { current: 'home' as const, canFont: true, theme: 'system' as const, onHome: vi.fn(), onFont: vi.fn(), onInstall: vi.fn(), onIntro: vi.fn(), onTheme: vi.fn(), ...over };
  act(() => render(<AppHeader {...props} />, host));
  return props;
};

describe('상단 바', () => {
  it('TC#113 로고·메뉴·화면 메뉴가 있고 지금 메뉴가 표시된다', () => {
    const p = show();
    const nav = host.querySelector('nav[aria-label="메뉴"]')!;
    expect([...nav.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual(['소개', '작업', '폰트 받기', '설치 방법']);
    expect(nav.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('작업');
    act(() => (host.querySelector('button[aria-label="작업 목록으로"]') as HTMLButtonElement).click());
    expect(p.onHome).toHaveBeenCalledTimes(1);
    act(() => [...nav.querySelectorAll('button')][2].click());
    expect(p.onFont).toHaveBeenCalledTimes(1);
  });

  it('TC#113 회차를 저장한 작업이 없으면 폰트 받기를 누를 수 없고 이유를 둔다', () => {
    show({ canFont: false });
    const nav = host.querySelector('nav[aria-label="메뉴"]')!;
    const font = [...nav.querySelectorAll('button')][2] as HTMLButtonElement;
    expect(font.disabled).toBe(true);
    expect(font.getAttribute('title')).toBe('한 회차를 먼저 써 주세요');
  });

  it('TC#128 설치 방법은 회차가 없어도 눌리고 지금 메뉴로 표시된다', () => {
    const p = show({ canFont: false, current: 'install' });
    const nav = host.querySelector('nav[aria-label="메뉴"]')!;
    const install = [...nav.querySelectorAll('button')][3] as HTMLButtonElement;
    expect(install.disabled).toBe(false);
    expect(install.getAttribute('aria-current')).toBe('page');
    act(() => install.click());
    expect(p.onInstall).toHaveBeenCalledTimes(1);
  });

  it('TC#132 소개를 누르면 알려지고 메인에서 지금 메뉴로 표시된다', () => {
    const p = show({ current: 'intro' });
    const nav = host.querySelector('nav[aria-label="메뉴"]')!;
    const intro = [...nav.querySelectorAll('button')][0] as HTMLButtonElement;
    expect(intro.getAttribute('aria-current')).toBe('page');
    act(() => intro.click());
    expect(p.onIntro).toHaveBeenCalledTimes(1);
  });

  it('TC#113 화면 메뉴에서 고른 값이 알려진다', () => {
    const p = show({ theme: 'light' });
    const menu = host.querySelector('[aria-label="화면 밝기"]')!;
    const radios = [...menu.querySelectorAll('input[type="radio"]')] as HTMLInputElement[];
    expect(radios.map((r) => r.closest('label')?.textContent?.trim())).toEqual(['기기 설정', '라이트', '다크']);
    expect(radios.find((r) => r.checked)?.value).toBe('light');
    act(() => {
      radios[2].checked = true;
      radios[2].dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(p.onTheme).toHaveBeenCalledWith('dark');
  });

  it('TC#113 작은 화면 메뉴에도 같은 항목과 이유가 있고, 고르면 열린 메뉴가 닫힌다', () => {
    const p = show({ canFont: false });
    const narrow = host.querySelector('details.app-narrow') as HTMLDetailsElement;
    const nav = narrow.querySelector('nav[aria-label="메뉴 (작은 화면)"]')!;
    expect([...nav.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual(['소개', '작업', '폰트 받기', '설치 방법']);
    expect(narrow.textContent).toContain('한 회차를 먼저 써 주세요');
    expect((nav.querySelectorAll('button')[3] as HTMLButtonElement).disabled).toBe(false);
    narrow.open = true;
    act(() => (nav.querySelectorAll('button')[1] as HTMLButtonElement).click());
    expect(p.onHome).toHaveBeenCalledTimes(1);
    expect(narrow.open).toBe(false);

    narrow.open = true;
    const radio = narrow.querySelector('input[value="dark"]') as HTMLInputElement;
    act(() => {
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(p.onTheme).toHaveBeenCalledWith('dark');
    expect(narrow.open).toBe(false);

    const wide = host.querySelector('details.app-wide') as HTMLDetailsElement;
    wide.open = true;
    const light = wide.querySelector('input[value="light"]') as HTMLInputElement;
    act(() => {
      light.checked = true;
      light.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(wide.open).toBe(false);
  });
});
