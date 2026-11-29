import { COMMON_SYLLABLES, keysOf } from './jamo';

const COMMON_KEYS = COMMON_SYLLABLES.map(keysOf);

export const KEY_WEIGHT: ReadonlyMap<string, number> = COMMON_KEYS.flat().reduce(
  (m, k) => m.set(k, (m.get(k) ?? 0) + 1),
  new Map<string, number>(),
);

export function coverage(have: ReadonlySet<string>): number {
  const done = COMMON_KEYS.filter((keys) => keys.every((k) => have.has(k))).length;
  return Math.round((done / COMMON_SYLLABLES.length) * 1000) / 10;
}
