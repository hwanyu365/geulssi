import { ALL_KEYS, ALL_SYLLABLES, COMMON_SYLLABLES, keysOf } from '../hangul/jamo';
import { KEY_WEIGHT, coverage } from '../hangul/coverage';
import { BANNED_SYLLABLES, SENTENCES } from '../data/sentences';

export interface RoundSize {
  sentences: number;
  chars: number | 'all';
}

export interface RoundOptions extends RoundSize {
  pool?: readonly string[];
  banned?: ReadonlySet<string>;
}

export interface Round {
  sentences: string[];
  chars: string[];
  coverageBefore: number;
  coverageAfter: number;
}

export const DEFAULT_ROUND: RoundSize = { sentences: 2, chars: 15 };

const syllablesOf = (text: string) => [...text].filter((ch) => keysOf(ch).length > 0);

export function scoreSentence(have: ReadonlySet<string>, text: string): number {
  const syllables = syllablesOf(text);
  if (!syllables.length) return 0;
  const fresh = new Set(syllables.flatMap(keysOf).filter((k) => !have.has(k)));
  let sum = 0;
  for (const k of fresh) sum += KEY_WEIGHT.get(k) ?? 0;
  return sum / syllables.length;
}

// 새 키 하나가 가중치 합보다 앞서도록 키 수에 큰 값을 곱한다.
function charGain(have: ReadonlySet<string>, ch: string): number {
  let gain = 0;
  for (const k of keysOf(ch)) if (!have.has(k)) gain += 1000 + (KEY_WEIGHT.get(k) ?? 0);
  return gain;
}

function bestOf(have: ReadonlySet<string>, pool: readonly string[]): string | undefined {
  let best: string | undefined;
  let bestGain = 0;
  for (const ch of pool) {
    const g = charGain(have, ch);
    if (g > bestGain) {
      bestGain = g;
      best = ch;
    }
  }
  return best;
}

export function planRound(have: ReadonlySet<string>, options: RoundOptions): Round {
  const banned = options.banned ?? BANNED_SYLLABLES;
  const next = new Set(have);
  const add = (ch: string) => keysOf(ch).forEach((k) => next.add(k));

  const remaining = (options.pool ?? SENTENCES).filter((s) => !syllablesOf(s).some((ch) => banned.has(ch)));
  const sentences: string[] = [];
  while (sentences.length < options.sentences && remaining.length) {
    let bi = -1;
    let bs = 0;
    remaining.forEach((s, i) => {
      const score = scoreSentence(next, s);
      if (score > bs) {
        bs = score;
        bi = i;
      }
    });
    if (bi < 0) break;
    const [picked] = remaining.splice(bi, 1);
    sentences.push(picked);
    syllablesOf(picked).forEach(add);
  }

  const common = COMMON_SYLLABLES.filter((ch) => !banned.has(ch));
  const commonSet = new Set(COMMON_SYLLABLES);
  const rare = ALL_SYLLABLES.filter((ch) => !commonSet.has(ch) && !banned.has(ch));
  const chars: string[] = [];
  const limit = options.chars === 'all' ? Infinity : options.chars;
  while (chars.length < limit && next.size < ALL_KEYS.size) {
    const picked = bestOf(next, common) ?? bestOf(next, rare);
    if (!picked) break;
    chars.push(picked);
    add(picked);
  }

  return { sentences, chars, coverageBefore: coverage(have), coverageAfter: coverage(next) };
}
