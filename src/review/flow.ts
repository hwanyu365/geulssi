import { isAscii } from '../latin/ascii';
import { neededRoles, piecesOf, type Piece, type Review, type Role } from '../jamo/split';

export const JAMO = {
  c: 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',
  j: 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',
  k: ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ',
};

export const ROLE_NAME: Record<Role, string> = { cho: '초성', jung: '중성', jong: '종성' };

export function jamoParts(syllable: string): { role: Role; jamo: string }[] {
  const i = syllable.charCodeAt(0) - 0xac00;
  if (syllable.length !== 1 || i < 0 || i >= 11172) return [];
  const c = Math.floor(i / 588);
  const j = Math.floor((i % 588) / 28);
  const k = i % 28;
  const parts: { role: Role; jamo: string }[] = [
    { role: 'cho', jamo: JAMO.c[c] },
    { role: 'jung', jamo: JAMO.j[j] },
  ];
  if (k) parts.push({ role: 'jong', jamo: JAMO.k[k] });
  return parts;
}

export type CheckStatus = { kind: 'ok' } | { kind: 'missing'; role: Role } | { kind: 'extra' };

export function checkStatus(r: Review): CheckStatus {
  if (isAscii(r.syllable)) return { kind: 'ok' };
  const needed = neededRoles(r.syllable);
  const missing = needed.find((role) => !r.roles.includes(role));
  if (missing) return { kind: 'missing', role: missing };
  if (r.roles.some((role) => !needed.includes(role))) return { kind: 'extra' };
  return { kind: 'ok' };
}

/** 확인하기에 들어올 때 정하는 확인할 칸 목록. 고쳐서 맞아져도 이 목록에서 빼지 않는다. */
export const buildQueue = (reviews: readonly Review[]) => reviews.flatMap((r, i) => (r.needsCheck && !r.discarded ? [i] : []));

export const canAdvance = (r: Review) => r.discarded || !r.needsCheck;

export const restore = (r: Review): Review => ({ ...r, discarded: false });

/** 버린 상태 그대로일 때만 되돌린다 → 버린 뒤 다시 칠한 결과를 덮지 않는다. */
export const undoable = (r: Review) => r.discarded;

export const pieceSource = (reviews: readonly Review[], piece: Piece) =>
  reviews.findIndex((r) => r.syllable === piece.from && piecesOf(r).some((p) => p.key === piece.key));
