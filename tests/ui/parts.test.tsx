// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClosedBanner, RoundBar } from '../../src/ui/parts';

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

describe('회차 바', () => {
  it('TC#121 나가기·작업 이름·회차·단계·칸 수가 있고 나가기를 누르면 알려진다', () => {
    const exit = vi.fn();
    act(() => render(<RoundBar exit={{ label: '그만두기', close: true, onClick: exit }} name="내 글씨" round={4} step={2} count="12 / 34 칸" />, host));
    const btn = host.querySelector('button[aria-label="그만두기"]') as HTMLButtonElement;
    act(() => btn.click());
    expect(exit).toHaveBeenCalledTimes(1);
    expect(host.querySelector('.round-name')?.textContent).toBe('내 글씨');
    expect(host.textContent).toContain('4회차');
    expect(host.querySelector('.steps li.now')?.textContent).toBe('02 쓰기');
    expect(host.querySelector('.round-count')?.textContent).toBe('12 / 34 칸');
    act(() => render(<RoundBar exit={{ label: '작업 목록으로', onClick: exit }} name="내 글씨" round={4} step={1} />, host));
    expect(host.querySelector('.round-count')).toBeNull();
    expect(host.querySelector('button[aria-label="작업 목록으로"]')).not.toBeNull();
  });
});
