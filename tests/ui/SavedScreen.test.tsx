// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { newProject, remainingRounds, TARGET_COVERAGE, type Project } from '../../src/project/project';
import { SavedScreen } from '../../src/ui/SavedScreen';
import { leftText } from '../../src/ui/view';

const host = document.createElement('div');
document.body.append(host);
afterEach(() => act(() => render(null, host)));

const project: Project = {
  ...newProject({ id: 'p', name: '내 글씨', mode: 'normal', now: '2026-11-30T00:00:00.000Z' }),
  rounds: [{ n: 1, sentences: ['오늘은 맑다'], chars: ['곰', '오'], coverageBefore: 62, coverageAfter: 71, savedAt: '2026-11-30T01:00:00.000Z' }],
};
const show = (after: number) => act(() => render(<SavedScreen project={project} before={62} after={after} onFont={() => {}} onNext={() => {}} onHome={() => {}} />, host));

describe('회차 저장 결과 화면', () => {
  it('TC#125 저장 완료·지금 %·남은 예상 회차·주 버튼·이번 회차에 쓴 글자', () => {
    show(71);
    expect(host.textContent).toContain('1회차 저장 완료');
    expect(host.querySelector('.saved-after')?.textContent).toBe('71%');
    expect(host.querySelector('.saved-main .lead')?.textContent).toBe(`${TARGET_COVERAGE}%까지 ${leftText(remainingRounds(project))}.`);
    expect(host.querySelector('.btn-primary')?.textContent?.startsWith('다음 회차 쓰기')).toBe(true);
    expect([...host.querySelectorAll('.written [data-glyph]')].map((e) => e.getAttribute('data-glyph'))).toEqual(['오', '늘', '은', '맑', '다', '곰']);
    show(92);
    expect(host.querySelector('.btn-primary')?.textContent?.startsWith('폰트 받기')).toBe(true);
  });
});
