import { describe, expect, it } from 'vitest';
import { ALL_KEYS, COMMON_SYLLABLES, keysOf } from '../../src/hangul/jamo';
import { coverage } from '../../src/hangul/coverage';
import { DEFAULT_ROUND, planRound, scoreSentence } from '../../src/plan/select';
import { BANNED_SYLLABLES, SENTENCES } from '../../src/data/sentences';

const syllables = (s: string) => [...s].filter((ch) => keysOf(ch).length > 0);

describe('쓸 내용 고르기', () => {
  it('TC#1 예상 완성도가 고른 묶음의 키를 더해 다시 센 값과 같다', () => {
    const plan = planRound(new Set(), DEFAULT_ROUND);
    const have = new Set<string>();
    for (const ch of [...plan.sentences.flatMap(syllables), ...plan.chars]) keysOf(ch).forEach((k) => have.add(k));
    expect(plan.coverageBefore).toBe(0);
    expect(plan.coverageAfter).toBe(coverage(have));
  });

  it('TC#2 첫 문장은 금지 음절을 거른 후보 중 점수가 최대다', () => {
    const score = (s: string) => scoreSentence(new Set(), s);
    const allowed = (banned: ReadonlySet<string>) => SENTENCES.filter((s) => !syllables(s).some((ch) => banned.has(ch)));
    const best = (banned: ReadonlySet<string>) => Math.max(...allowed(banned).map(score));

    const plan = planRound(new Set(), DEFAULT_ROUND);
    expect(score(plan.sentences[0])).toBe(best(BANNED_SYLLABLES));

    const top = SENTENCES.reduce((a, b) => (score(b) > score(a) ? b : a));
    const banned = new Set([syllables(top)[0]]);
    const avoided = planRound(new Set(), { ...DEFAULT_ROUND, banned });
    expect(avoided.sentences).not.toContain(top);
    expect(score(avoided.sentences[0])).toBe(best(banned));
    expect(best(banned)).toBeLessThanOrEqual(score(top));
  });

  it('TC#3 흔한 글자로 채울 키가 남아 있으면 드문 글자를 고르지 않는다', () => {
    const plan = planRound(new Set(), { sentences: 0, chars: 'all' });
    const common = new Set(COMMON_SYLLABLES);
    const have = new Set<string>();
    for (const ch of plan.chars) {
      if (!common.has(ch)) {
        const coverable = COMMON_SYLLABLES.some((c) => keysOf(c).some((k) => !have.has(k)));
        expect(coverable).toBe(false);
      }
      keysOf(ch).forEach((k) => have.add(k));
    }
    expect(plan.chars.some((ch) => !common.has(ch))).toBe(true);
  });

  it('TC#4 비속어 음절은 문장·보충 글자에 나오지 않는다', () => {
    const first = planRound(new Set(), { sentences: 0, chars: 1 }).chars[0];
    const banned = new Set([first]);
    const pool = [`${first}${first}`, ...SENTENCES];
    const plan = planRound(new Set(), { sentences: 3, chars: 15, pool, banned });
    expect(plan.chars).not.toContain(first);
    expect(plan.sentences.some((s) => s.includes(first))).toBe(false);
  });

  it('TC#51 기본 분량·한 번에 전부·문장 없음', () => {
    expect(DEFAULT_ROUND).toEqual({ sentences: 2, chars: 15 });
    const def = planRound(new Set(), DEFAULT_ROUND);
    expect(def.sentences).toHaveLength(2);
    expect(def.chars).toHaveLength(15);

    const all = planRound(new Set(), { sentences: 2, chars: 'all' });
    const have = new Set<string>();
    for (const ch of [...all.sentences.flatMap(syllables), ...all.chars]) keysOf(ch).forEach((k) => have.add(k));
    expect(have.size).toBe(ALL_KEYS.size);
    expect(all.coverageAfter).toBe(100);

    const none = planRound(new Set(), { sentences: 2, chars: 15, pool: [] });
    expect(none.sentences).toEqual([]);
    expect(none.chars).toHaveLength(15);
  });
});
