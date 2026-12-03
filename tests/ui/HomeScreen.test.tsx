// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newProject, type Project } from '../../src/project/project';
import { HomeScreen } from '../../src/ui/HomeScreen';

const host = document.createElement('div');
document.body.append(host);
afterEach(() => act(() => render(null, host)));

const round = { n: 1, sentences: [], chars: [], coverageBefore: 0, coverageAfter: 12, savedAt: '2026-11-29T10:00:00.000Z' };
const saved: Project = { ...newProject({ id: 'a', name: '내 글씨', mode: 'normal', now: '2026-11-20T00:00:00.000Z' }), rounds: [round], updatedAt: round.savedAt };
const fresh = newProject({ id: 'b', name: '편지용', mode: 'normal', now: '2026-11-21T00:00:00.000Z' });

const show = (projects: Project[]) => {
  const props = { projects, notice: null, onCreate: vi.fn(), onOpen: vi.fn(), onImport: vi.fn(), onDelete: vi.fn(), onFont: vi.fn() };
  act(() => render(<HomeScreen {...props} />, host));
  return props;
};
const buttons = () => [...host.querySelectorAll('button')].map((b) => b.textContent?.trim() ?? '');

describe('작업 화면', () => {
  it('TC#119 견본·완성도·이어 쓰기·폰트 받기·격자 64칸·작업 목록이 보인다', () => {
    const p = show([saved, fresh]);
    const hero = host.querySelector('[aria-label="다람쥐 헌 쳇바퀴에 타고파"]');
    expect(hero).not.toBeNull();
    expect(host.textContent).toContain('N° 01 — 내 글씨');
    expect(host.querySelector('.hero-pct')?.textContent).toMatch(/^\d+%$/);
    expect(buttons().some((b) => b.startsWith('이어 쓰기'))).toBe(true);
    const font = [...host.querySelectorAll('button')].find((b) => b.textContent?.includes('지금 모은 글씨로 폰트 받기'))!;
    act(() => font.click());
    expect(p.onFont).toHaveBeenCalledWith(saved);
    expect(host.querySelectorAll('[data-glyph]').length).toBe(64);
    expect([...host.querySelectorAll('.work-name')].map((e) => e.textContent)).toEqual(['내 글씨', '편지용']);
  });

  it('TC#119 회차가 없는 작업이 가장 최근이면 폰트 받기를 두지 않는다', () => {
    show([fresh]);
    expect(buttons().some((b) => b.includes('폰트 받기'))).toBe(false);
    expect(buttons().some((b) => b.startsWith('첫 회 쓰기'))).toBe(true);
  });

  it('TC#119 가져오기는 버튼 모양이고 파일 입력은 가려져 있다', () => {
    show([saved]);
    const input = host.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.classList.contains('visually-hidden')).toBe(true);
    expect(input.closest('label')?.classList.contains('btn')).toBe(true);
  });
});

describe('첫 방문 화면', () => {
  it('TC#119 제목·새 폰트 만들기 상자가 보이고 설명 숫자·순서는 없다', () => {
    show([]);
    expect(host.querySelector('h1')?.textContent).toBe('어떤 글씨로 만들까요?');
    expect(host.querySelectorAll('.stat-num').length).toBe(0);
    expect(host.querySelector('.how')).toBeNull();
    expect(host.querySelector('form h2')?.textContent).toBe('새 폰트 만들기');
    expect(buttons().some((b) => b.startsWith('첫 회 쓰러 가기'))).toBe(true);
    const input = host.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.classList.contains('visually-hidden')).toBe(true);
  });
});
