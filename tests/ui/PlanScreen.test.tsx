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
      render(<PlanScreen project={project} plan={plan} sizeIndex={0} onSize={onSize} way="write" onWay={() => {}} onStart={() => {}} onFont={() => {}} onHome={() => {}} />, host),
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
