// @vitest-environment happy-dom
import { IDBFactory } from 'fake-indexeddb';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app';

const host = document.createElement('div');
document.body.append(host);
afterEach(() => {
  act(() => render(null, host));
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const settle = async (until: () => boolean) => {
  for (let i = 0; i < 100 && !until(); i++) await act(() => new Promise((r) => setTimeout(r, 10)));
  expect(until()).toBe(true);
};
const bannerButtons = () => [...host.querySelectorAll('.banner')].flatMap((b) => [...b.querySelectorAll('button')].map((x) => x.textContent?.trim()));
const closedBanner = () => [...host.querySelectorAll('.banner')].find((b) => b.textContent?.includes('이 탭에서는 더 저장되지 않아요'));

describe('연결이 닫힌 탭의 화면', () => {
  it('TC#112 다른 연결이 버전을 올리면 작업 목록과 다음 화면에 닫기 없는 배너가 남고, 새로 고침을 누르면 페이지를 다시 연다', async () => {
    const factory = new IDBFactory();
    vi.stubGlobal('indexedDB', factory);
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {});
    act(() => render(<App />, host));
    await settle(() => !!host.querySelector('.intro-start'));
    act(() => (host.querySelector('.intro-start') as HTMLButtonElement).click());
    await settle(() => !!host.querySelector('#new-name'));
    expect(location.hash).toBe('#work');
    expect(closedBanner()).toBeUndefined();

    await act(
      () =>
        new Promise<void>((resolve, reject) => {
          const req = factory.open('geulssi', 3);
          req.onsuccess = () => {
            req.result.close();
            resolve();
          };
          req.onerror = () => reject(req.error);
          req.onblocked = () => reject(new Error('blocked'));
        }),
    );
    await settle(() => !!closedBanner());
    expect(bannerButtons()).toEqual(['새로 고침']);
    expect(host.textContent).not.toContain('이 창에서는 저장되지 않아요');

    const name = host.querySelector('#new-name') as HTMLInputElement;
    act(() => {
      name.value = '내 글씨';
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => (host.querySelector('form') as HTMLFormElement).requestSubmit());
    await settle(() => host.textContent?.includes('쓰기 시작') ?? false);
    expect(closedBanner()).toBeDefined();
    expect(bannerButtons()).toEqual(['새로 고침']);

    act(() => (closedBanner()!.querySelector('button') as HTMLButtonElement).click());
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('메인과 작업 쪽 주소', () => {
  it('TC#131 처음 열 때는 기록을 더하지 않고, 시작하기는 기록을 하나 더하며, 뒤로·앞으로 가기는 그 주소의 화면이 된다', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    history.replaceState(null, '', location.pathname);
    const pushes = vi.spyOn(history, 'pushState');
    act(() => render(<App />, host));
    await settle(() => !!host.querySelector('.intro-start'));
    expect(pushes).not.toHaveBeenCalled();
    expect(location.hash).toBe('');

    act(() => (host.querySelector('.intro-start') as HTMLButtonElement).click());
    await settle(() => !!host.querySelector('#new-name'));
    expect(pushes).toHaveBeenCalledTimes(1);
    expect(location.hash).toBe('#work');

    act(() => {
      history.replaceState(null, '', location.pathname);
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await settle(() => !!host.querySelector('.intro-start'));
    act(() => {
      history.replaceState(null, '', '#work');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await settle(() => !!host.querySelector('#new-name'));
    expect(pushes).toHaveBeenCalledTimes(1);
  });
});
