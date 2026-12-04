// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/project/project', async (orig) => {
  const actual = await orig<typeof import('../../src/project/project')>();
  return { ...actual, ROUND_SIZE: { ...actual.ROUND_SIZE, normal: { sentences: 3, chars: 21 } } };
});

const { HomeScreen } = await import('../../src/ui/HomeScreen');
const { IntroScreen } = await import('../../src/ui/IntroScreen');

const host = document.createElement('div');
document.body.append(host);
afterEach(() => act(() => render(null, host)));

describe('회차 분량 문구', () => {
  it('TC#135 메인 순서 01 과 새 폰트 만들기 설명의 숫자가 일반 작업의 기본 분량을 따른다', () => {
    act(() => render(<IntroScreen onStart={() => {}} />, host));
    expect(host.querySelector('.intro-steps > li p')?.textContent).toContain('문장 3개와 글자 21자');
    act(() => render(<HomeScreen projects={[]} notice={null} onCreate={() => {}} onOpen={() => {}} onImport={() => {}} onDelete={() => {}} onFont={() => {}} />, host));
    expect(host.querySelector('.choice-desc')?.textContent).toContain('문장 3개 + 글자 21자');
  });
});
