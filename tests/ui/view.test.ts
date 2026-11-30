import { describe, expect, it } from 'vitest';
import { cellsFromRound } from '../../src/draw/cells';
import { ASCII_CHARS, asciiKey } from '../../src/latin/ascii';
import { planAscii } from '../../src/latin/ascii';
import { planRound } from '../../src/plan/select';
import { newProject, poolFor, type Project } from '../../src/project/project';
import { STEP, fontTarget, homeView, leftText, nextButton, projectCard, savedPrimary, sizeOptions, storeNotice, writeContext } from '../../src/ui/view';

const TODAY = new Date('2026-11-29T12:00:00Z');
const make = (over: Partial<Project> = {}): Project => ({ ...newProject({ id: 'p', name: '지우 글씨', mode: 'kid', now: '2026-11-20T09:00:00.000Z' }), ...over });
const round = (n: number, savedAt: string) => ({ n, sentences: [], chars: [], coverageBefore: 0, coverageAfter: 10, savedAt });

describe('화면 값', () => {
  it('TC#69 작업 카드 행동·날짜', () => {
    expect(projectCard(make(), TODAY)).toMatchObject({ action: '첫 회 쓰기', date: '11월 20일', kid: true, coverage: 0 });
    const p = make({ rounds: [round(1, '2026-11-21T09:00:00.000Z'), round(2, '2026-11-28T09:00:00.000Z')] });
    expect(projectCard(p, TODAY)).toMatchObject({ action: '이어 쓰기 · 3회차', date: '11월 28일' });
    expect(projectCard(make({ createdAt: '2025-03-02T09:00:00.000Z' }), TODAY).date).toBe('2025년 3월 2일');
  });

  it('TC#70 분량 선택지의 칸 수와 영문·숫자 다 모음', () => {
    const have = new Set<string>();
    const opts = sizeOptions('normal', have);
    expect(opts.map((o) => o.label)).toEqual(['기본', '적게', '많이', '한 번에 전부', '영문·숫자']);
    for (const o of opts.slice(0, 4)) {
      const plan = planRound(have, { ...(o.size as object), pool: poolFor('normal') } as Parameters<typeof planRound>[1]);
      expect(o.cells).toBe(cellsFromRound(plan).length);
    }
    expect(opts[4]).toMatchObject({ cells: 94, disabled: false });
    const full = new Set(ASCII_CHARS.map(asciiKey));
    expect(sizeOptions('kid', full)[4]).toMatchObject({ cells: planAscii(full).chars.length, disabled: true, note: '다 모았어요' });
  }, 30000);

  it('TC#71 회차 저장 결과 주 행동', () => {
    expect(savedPrimary(90)).toBe('font');
    expect(savedPrimary(95.2)).toBe('font');
    expect(savedPrimary(89.9)).toBe('next');
  });

  it('TC#72 화면 단계 번호', () => {
    expect(STEP).toEqual({ plan: 1, write: 2, paper: 2, review: 3, saved: 4 });
  });

  it('TC#73 소개 펼침과 주 행동', () => {
    expect(homeView([])).toEqual({ intro: 'open', primary: { kind: 'create' } });
    const older = make({ id: 'a', updatedAt: '2026-11-21T00:00:00.000Z' });
    const newer = make({ id: 'b', updatedAt: '2026-11-28T00:00:00.000Z' });
    expect(homeView([older, newer])).toEqual({ intro: 'collapsed', primary: { kind: 'continue', project: newer } });
  });
});

describe('쓰기 화면 값', () => {
  it('TC#80 칸 번호마다 쓰기 맥락', () => {
    const round = { sentences: ['젖은 옷을!', '숲'], chars: ['넨', '왼'] };
    expect(writeContext(round, 0)).toEqual({ kind: 'sentence', text: '젖은 옷을!', at: 0 });
    expect(writeContext(round, 2)).toEqual({ kind: 'sentence', text: '젖은 옷을!', at: 3 });
    expect(writeContext(round, 4)).toEqual({ kind: 'sentence', text: '숲', at: 0 });
    expect(writeContext(round, 5)).toEqual({ kind: 'chars', label: '보충 글자' });
    expect(writeContext({ sentences: [], chars: ['A', '1'] }, 1)).toEqual({ kind: 'chars', label: '영문·숫자' });
  });

  it('TC#81 다음 버튼 문구와 건너뛰기 안내', () => {
    expect(nextButton(0, 3, false)).toEqual({ label: '다음 글자', skip: false });
    expect(nextButton(1, 3, true)).toEqual({ label: '다음 글자', skip: true });
    expect(nextButton(2, 3, true)).toEqual({ label: '다 썼어요, 확인하기', skip: true });
    expect(nextButton(2, 3, false)).toEqual({ label: '다 썼어요, 확인하기', skip: false });
  });
});

describe('저장소 안내', () => {
  it('TC#105 연결이 닫혔으면 닫힘, 저장소를 못 열었으면 저장 안 됨, 아니면 없음', () => {
    expect(storeNotice({ opened: false, closed: true })).toBe('closed');
    expect(storeNotice({ opened: false, closed: false })).toBe('unsaved');
    expect(storeNotice({ opened: true, closed: false })).toBeNull();
  });
});

describe('폰트 받기 메뉴 대상', () => {
  it('TC#114 가장 최근에 회차를 저장한 작업을 고르고, 없으면 없음이다', () => {
    const round = (savedAt: string) => ({ n: 1, sentences: [], chars: [], coverageBefore: 0, coverageAfter: 1, savedAt });
    const a = { ...newProject({ id: 'a', name: '가', mode: 'normal', now: '2026-11-01T00:00:00.000Z' }), rounds: [round('2026-11-10T00:00:00.000Z')] };
    const b = { ...newProject({ id: 'b', name: '나', mode: 'normal', now: '2026-11-20T00:00:00.000Z' }), rounds: [round('2026-11-05T00:00:00.000Z'), round('2026-11-12T00:00:00.000Z')] };
    const fresh = newProject({ id: 'c', name: '다', mode: 'normal', now: '2026-11-29T00:00:00.000Z' });
    expect(fontTarget([a, b, fresh])?.id).toBe('b');
    expect(fontTarget([a, fresh])?.id).toBe('a');
    expect(fontTarget([fresh])).toBeNull();
    expect(fontTarget([])).toBeNull();
  });
});

describe('남은 회차 문구', () => {
  it('TC#118 0 이면 90%를 넘었어요, 아니면 약 n회 남음', () => {
    expect(leftText(0)).toBe('90%를 넘었어요');
    expect(leftText(2)).toBe('약 2회 남음');
  });
});
