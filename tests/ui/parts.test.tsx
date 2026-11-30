// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClosedBanner } from '../../src/ui/parts';

const host = document.createElement('div');
document.body.append(host);
afterEach(() => act(() => render(null, host)));

describe('연결이 닫힌 배너', () => {
  it('TC#106 닫기 버튼이 없고, 새로 고침을 누르면 페이지를 다시 연다', () => {
    const reload = vi.fn();
    act(() => render(<ClosedBanner onReload={reload} />, host));
    const buttons = [...host.querySelectorAll('button')].map((b) => b.textContent?.trim());
    expect(buttons).toEqual(['새로 고침']);
    expect(host.textContent).toContain('이 탭에서는 더 저장되지 않아요');
    act(() => host.querySelector('button')!.click());
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
