import { cellsFromRound } from '../draw/cells';
import { coverage } from '../hangul/coverage';
import { ASCII_TOTAL, asciiCount, planAscii } from '../latin/ascii';
import { planRound, type RoundSize } from '../plan/select';
import { haveKeys, poolFor, ROUND_SIZE, TARGET_COVERAGE, type Mode, type Project } from '../project/project';

export function sizesFor(mode: Mode): { label: string; size: RoundSize | 'ascii' }[] {
  const base = ROUND_SIZE[mode];
  return [
    { label: '기본', size: base },
    { label: '적게', size: { sentences: 1, chars: Math.max(5, Math.round(Number(base.chars) / 2)) } },
    { label: '많이', size: { sentences: 3, chars: Number(base.chars) + 10 } },
    { label: '한 번에 전부', size: { sentences: base.sentences, chars: 'all' } },
    { label: '영문·숫자', size: 'ascii' },
  ];
}

export const planFor = (mode: Mode, have: ReadonlySet<string>, size: RoundSize | 'ascii') =>
  size === 'ascii' ? planAscii(have) : planRound(have, { ...size, pool: poolFor(mode) });

export interface SizeOption {
  label: string;
  size: RoundSize | 'ascii';
  cells: number;
  disabled: boolean;
  note?: string;
}

export function sizeOptions(mode: Mode, have: ReadonlySet<string>): SizeOption[] {
  return sizesFor(mode).map(({ label, size }) => {
    const cells = cellsFromRound(planFor(mode, have, size)).length;
    const full = size === 'ascii' && asciiCount(have) === ASCII_TOTAL;
    return full ? { label, size, cells, disabled: true, note: '다 모았어요' } : { label, size, cells, disabled: false };
  });
}

export function formatDate(iso: string, today: Date): string {
  const d = new Date(iso);
  const md = `${d.getMonth() + 1}월 ${d.getDate()}일`;
  return d.getFullYear() === today.getFullYear() ? md : `${d.getFullYear()}년 ${md}`;
}

export function projectCard(p: Project, today: Date) {
  const last = p.rounds.at(-1);
  return {
    action: last ? `이어 쓰기 · ${p.rounds.length + 1}회차` : '첫 회 쓰기',
    date: formatDate(last?.savedAt ?? p.createdAt, today),
    coverage: coverage(haveKeys(p)),
    kid: p.mode === 'kid',
  };
}

export type HomePrimary = { kind: 'create' } | { kind: 'continue'; project: Project };

export function homeView(projects: readonly Project[]): { intro: 'open' | 'collapsed'; primary: HomePrimary } {
  if (!projects.length) return { intro: 'open', primary: { kind: 'create' } };
  const latest = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return { intro: 'collapsed', primary: { kind: 'continue', project: latest } };
}

export const savedPrimary = (after: number): 'font' | 'next' => (after >= TARGET_COVERAGE ? 'font' : 'next');

export const STEP = { plan: 1, write: 2, paper: 2, review: 3, saved: 4 } as const;
export const STEP_NAMES = ['쓸 내용', '쓰기', '확인', '저장'] as const;

export const nextButton = (index: number, total: number, empty: boolean) => ({ label: index === total - 1 ? '다 썼어요, 확인하기' : '다음 글자', skip: empty });

type Btn = { label: string; href: string | null };

export function downloadButtons(s: { busy: boolean; otfUrl?: string; woff2Url?: string }): { otf: Btn; web: Btn } {
  return {
    otf: { label: s.busy && !s.otfUrl ? '만드는 중…' : '내 폰트 받기', href: s.otfUrl ?? null },
    web: { label: s.woff2Url ? '웹용 받기' : '웹용 파일 준비 중', href: s.woff2Url ?? null },
  };
}

export const WORK_HASH = '#work';

export function firstScreen(hasProjects: boolean, hash: string): 'intro' | 'home' {
  return hasProjects || hash === WORK_HASH ? 'home' : 'intro';
}

const hashOf = (screen: string) => (screen === 'intro' ? '' : WORK_HASH);

export function historyStep(prev: string | null, next: string, hash: string): { mode: 'push' | 'replace'; hash: string } | null {
  const want = hashOf(next);
  if (hash === want) return null;
  if (prev !== null && (prev === 'intro') !== (next === 'intro')) return { mode: 'push', hash: want };
  return { mode: 'replace', hash: want };
}

export function screenForHash<S extends string>(hash: string, current: S): S | 'intro' | 'home' {
  if (hash !== WORK_HASH) return 'intro';
  return current === 'intro' ? 'home' : current;
}

export const isWide = () => globalThis.matchMedia?.('(min-width: 1024px)').matches ?? false;

export const LOW_COVERAGE = 50;
export const lowCoverage = (coverage: number) => coverage < LOW_COVERAGE;

export type StoreNotice = 'closed' | 'unsaved' | null;

export function storeNotice(s: { opened: boolean; closed: boolean }): StoreNotice {
  if (s.closed) return 'closed';
  return s.opened ? null : 'unsaved';
}

const lastSaved = (p: Project) => p.rounds.at(-1)?.savedAt ?? '';

export function fontTarget(projects: readonly Project[]): Project | null {
  return projects.filter((p) => p.rounds.length > 0).reduce<Project | null>((best, p) => (!best || lastSaved(p) > lastSaved(best) ? p : best), null);
}

export const leftText = (rounds: number) => (rounds === 0 ? '90%를 넘었어요' : `약 ${rounds}회 남음`);
