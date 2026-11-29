import { coverage } from '../hangul/coverage';
import type { Round } from '../plan/select';

export type AsciiKind = 'digit' | 'upper' | 'lower' | 'symbol';

export function asciiKind(ch: string): AsciiKind {
  if (ch >= '0' && ch <= '9') return 'digit';
  if (ch >= 'A' && ch <= 'Z') return 'upper';
  if (ch >= 'a' && ch <= 'z') return 'lower';
  return 'symbol';
}

const ORDER: AsciiKind[] = ['digit', 'upper', 'lower', 'symbol'];
const PRINTABLE = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));

export const ASCII_CHARS: string[] = ORDER.flatMap((k) => PRINTABLE.filter((ch) => asciiKind(ch) === k));
export const ASCII_TOTAL = ASCII_CHARS.length;

const ASCII_SET = new Set(ASCII_CHARS);
export const isAscii = (ch: string) => ASCII_SET.has(ch);
export const asciiKey = (ch: string) => `a${ch.charCodeAt(0)}`;

/** 칸 256 단위의 기준선·소문자 높이. 기준선은 폰트의 글자 바닥(em 0)이다. */
export const BASELINE = 225;
export const X_HEIGHT = 123;

export const asciiCount = (have: Iterable<string>) => {
  let n = 0;
  for (const k of have) if (/^a\d+$/.test(k) && isAscii(String.fromCharCode(Number(k.slice(1))))) n++;
  return n;
};

export function planAscii(have: ReadonlySet<string>): Round {
  const c = coverage(have);
  return { sentences: [], chars: ASCII_CHARS.filter((ch) => !have.has(asciiKey(ch))), coverageBefore: c, coverageAfter: c };
}
