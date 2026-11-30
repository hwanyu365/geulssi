// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cellsFromRound } from '../../src/draw/cells';
import { newProject } from '../../src/project/project';
import { PlanScreen } from '../../src/ui/PlanScreen';
import { planFor, sizesFor } from '../../src/ui/view';

const host = document.createElement('div');
document.body.append(host);
afterEach(() => act(() => render(null, host)));

describe('쓸 내용 화면', () => {
  it('TC#108 분량 선택지마다 칸 수, 완성도 문구, 고른 분량이 화면에 이어진다', () => {
    const project = newProject({ id: 'p', name: '내 글씨', mode: 'normal', now: '2026-11-30T00:00:00.000Z' });
    const sizes = sizesFor('normal');
    const plan = planFor('normal', new Set(), sizes[0].size);
    const onSize = vi.fn();
    act(() =>
      render(<PlanScreen project={project} plan={plan} sizeIndex={0} onSize={onSize} way="write" onWay={() => {}} onStart={() => {}} onFont={() => {}} />, host),
    );

    const labels = [...host.querySelectorAll('label.size')];
    expect(labels.map((l) => l.textContent?.trim())).toEqual(sizes.map((s) => `${s.label} · ${cellsFromRound(planFor('normal', new Set(), s.size)).length}칸`));
    expect(host.textContent).toContain(`모두 ${cellsFromRound(plan).length}칸`);
    expect(host.textContent).toContain(`오늘 다 쓰면 ${Math.round(plan.coverageAfter)}%`);

    const all = sizes.findIndex((s) => s.label === '한 번에 전부');
    act(() => (labels[all].querySelector('input') as HTMLInputElement).click());
    expect(onSize).toHaveBeenCalledWith(all);
  });
});

describe('쓸 내용 화면 구성', () => {
  it('TC#123 문장·보충 글자 칸·쓰기 방식·쓰기 시작이 있고 폰트 받기는 회차가 있을 때만 있다', () => {
    const project = newProject({ id: 'p', name: '내 글씨', mode: 'normal', now: '2026-11-30T00:00:00.000Z' });
    const plan = planFor('normal', new Set(), sizesFor('normal')[1].size);
    const show = (p: typeof project) =>
      act(() => render(<PlanScreen project={p} plan={plan} sizeIndex={1} onSize={() => {}} way="write" onWay={() => {}} onStart={() => {}} onFont={() => {}} />, host));
    show(project);
    for (const s of plan.sentences) expect(host.textContent).toContain(s);
    expect(host.querySelectorAll('.char-grid > span').length).toBe(plan.chars.length);
    expect([...host.querySelectorAll('.way .choice-title')].map((e) => e.textContent)).toEqual(['화면에 쓰기', '종이에 쓰기']);
    const texts = () => [...host.querySelectorAll('button')].map((b) => b.textContent?.trim() ?? '');
    expect(texts().some((t) => t.startsWith('쓰기 시작'))).toBe(true);
    expect(texts().some((t) => t.includes('폰트 받기'))).toBe(false);
    show({ ...project, rounds: [{ n: 1, sentences: [], chars: [], coverageBefore: 0, coverageAfter: 10, savedAt: '2026-11-30T01:00:00.000Z' }] });
    expect(texts().some((t) => t.includes('지금까지 모은 글씨로 폰트 받기'))).toBe(true);
  });
});
