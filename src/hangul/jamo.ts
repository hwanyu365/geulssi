const BASE = 0xac00;
export const SYLLABLE_COUNT = 11172;

/** 중성 번호로 본 모음 모양: 세로(ㅏ 등)·가로(ㅗ 등). 나머지는 복합 모음이다. */
export const VERTICAL: ReadonlySet<number> = new Set([0, 1, 2, 3, 4, 5, 6, 7, 20]);
export const HORIZONTAL: ReadonlySet<number> = new Set([8, 12, 13, 17, 18]);

function choBeol(j: number, k: number): number {
  if (k) return VERTICAL.has(j) ? 5 : HORIZONTAL.has(j) ? 6 : 7;
  if (VERTICAL.has(j)) return 0;
  if (j === 8 || j === 12 || j === 18) return 1;
  if (j === 13 || j === 17) return 2;
  return j === 9 || j === 10 || j === 11 || j === 19 ? 3 : 4;
}

const jungBeol = (c: number, k: number) => (c === 0 || c === 15 ? 1 : 0) + (k ? 2 : 0);

function jongBeol(j: number): number {
  if (j === 0 || j === 2 || j === 9) return 0;
  if ([4, 6, 11, 14, 16, 19, 20].includes(j)) return 1;
  if ([1, 3, 5, 7, 10, 15].includes(j)) return 2;
  return 3;
}

export function keysOf(ch: string): string[] {
  const i = ch.charCodeAt(0) - BASE;
  if (ch.length !== 1 || i < 0 || i >= SYLLABLE_COUNT) return [];
  const c = Math.floor(i / 588);
  const j = Math.floor((i % 588) / 28);
  const k = i % 28;
  const keys = [`c${c}.${choBeol(j, k)}`, `j${j}.${jungBeol(c, k)}`];
  if (k) keys.push(`k${k}.${jongBeol(j)}`);
  return keys;
}

export const ALL_SYLLABLES: string[] = Array.from({ length: SYLLABLE_COUNT }, (_, i) => String.fromCharCode(BASE + i));

export const ALL_KEYS: ReadonlySet<string> = new Set(ALL_SYLLABLES.flatMap(keysOf));

function ksx1001Syllables(): string[] {
  const decoder = new TextDecoder('euc-kr');
  const out: string[] = [];
  for (let hi = 0xb0; hi <= 0xc8; hi++) {
    for (let lo = 0xa1; lo <= 0xfe; lo++) {
      const ch = decoder.decode(new Uint8Array([hi, lo]));
      if (keysOf(ch).length) out.push(ch);
    }
  }
  return out;
}

export const COMMON_SYLLABLES: string[] = ksx1001Syllables();
