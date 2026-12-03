// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntroScreen } from '../../src/ui/IntroScreen';
import { STEP_NAMES } from '../../src/ui/view';

const host = document.createElement('div');
document.body.append(host);
afterEach(() => act(() => render(null, host)));

describe('메인 화면', () => {
  it('TC#130 제목·설명·시작하기·숫자 셋·순서 5단계·안심 안내·지원 브라우저가 있고 시작하기를 누르면 알려진다', () => {
    const onStart = vi.fn();
    act(() => render(<IntroScreen onStart={onStart} />, host));
    expect(host.querySelector('h1')?.textContent).toBe('내 손글씨가진짜 폰트가 돼요');
    expect(host.querySelector('.intro-hero .lead')?.textContent).toContain('11,172자');
    expect(host.querySelectorAll('.stat-num').length).toBe(3);
    const steps = [...host.querySelectorAll('.intro-steps > li')];
    expect(steps.map((li) => li.querySelector('.mono')?.textContent)).toEqual(['01', '02', '03', '04', '05']);
    expect(steps.map((li) => li.querySelector('h3')?.textContent)).toEqual([...STEP_NAMES, '받기·설치']);
    expect(host.querySelectorAll('.intro-safe > li').length).toBe(3);
    expect(host.querySelector('.intro-safe')?.textContent).toContain('서버로 보내지 않아요');
    expect(host.textContent).toContain('Chrome');
    const starts = [...host.querySelectorAll('button')].filter((b) => b.textContent?.startsWith('시작하기'));
    expect(starts.length).toBe(2);
    act(() => starts[0].click());
    act(() => starts[1].click());
    expect(onStart).toHaveBeenCalledTimes(2);
  });
});
