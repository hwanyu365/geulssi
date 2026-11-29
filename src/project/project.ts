import type { Adjust } from '../adjust/stroke';
import { KID_SENTENCES, SENTENCES } from '../data/sentences';
import { coverage } from '../hangul/coverage';
import { ALL_KEYS, keysOf } from '../hangul/jamo';
import { ASCII_CHARS, asciiKey } from '../latin/ascii';
import { collectPieces, type Piece, type Review } from '../jamo/split';
import { DEFAULT_ROUND, planRound, type Round, type RoundSize } from '../plan/select';
import { packBitmap, unpackBitmap } from './bitmap';

export const FORMAT = 'geulssi-project';
export const VERSION = 1;
export const TARGET_COVERAGE = 90;
const MAX_ROUNDS = 50;

export type Mode = 'normal' | 'kid';

export interface StoredPiece {
  bitmap: string;
  from: string;
}

export interface RoundRecord {
  n: number;
  sentences: string[];
  chars: string[];
  coverageBefore: number;
  coverageAfter: number;
  savedAt: string;
}

export interface Project {
  format: typeof FORMAT;
  version: typeof VERSION;
  id: string;
  name: string;
  mode: Mode;
  createdAt: string;
  updatedAt: string;
  pieces: Record<string, StoredPiece>;
  rounds: RoundRecord[];
  adjust?: Adjust;
}

export const ROUND_SIZE: Record<Mode, RoundSize> = {
  normal: DEFAULT_ROUND,
  kid: { sentences: 2, chars: 5 },
};

export const DEFAULT_ADJUST: Record<Mode, Adjust> = {
  normal: { strength: 40, stroke: true },
  kid: { strength: 0, stroke: true },
};

export const adjustOf = (p: Project): Adjust => p.adjust ?? DEFAULT_ADJUST[p.mode];

export const withAdjust = (p: Project, adjust: Adjust, now: string): Project => ({ ...p, adjust: { ...adjust }, updatedAt: now });

export const poolFor = (mode: Mode) => (mode === 'kid' ? KID_SENTENCES : SENTENCES);

export function newProject(o: { id: string; name: string; mode: Mode; now: string }): Project {
  return { format: FORMAT, version: VERSION, id: o.id, name: o.name, mode: o.mode, createdAt: o.now, updatedAt: o.now, pieces: {}, rounds: [] };
}

export const haveKeys = (p: Project) => new Set(Object.keys(p.pieces));

export function projectPieces(p: Project): Map<string, Piece> {
  return new Map(Object.entries(p.pieces).map(([key, s]) => [key, { key, from: s.from, bitmap: unpackBitmap(s.bitmap) }]));
}

export const planNext = (p: Project): Round => planRound(haveKeys(p), { ...ROUND_SIZE[p.mode], pool: poolFor(p.mode) });

export function saveRound(
  p: Project,
  round: { sentences: readonly string[]; chars: readonly string[] },
  reviews: readonly Review[],
  now: string,
): { project: Project; before: number; after: number } {
  const before = coverage(haveKeys(p));
  const pieces = { ...p.pieces };
  for (const [key, piece] of collectPieces(reviews)) {
    if (!pieces[key]) pieces[key] = { bitmap: packBitmap(piece.bitmap), from: piece.from };
  }
  const after = coverage(new Set(Object.keys(pieces)));
  const record: RoundRecord = {
    n: p.rounds.length + 1,
    sentences: [...round.sentences],
    chars: [...round.chars],
    coverageBefore: before,
    coverageAfter: after,
    savedAt: now,
  };
  return { project: { ...p, pieces, rounds: [...p.rounds, record], updatedAt: now }, before, after };
}

export function remainingRounds(p: Project): number {
  const have = haveKeys(p);
  let n = 0;
  while (coverage(have) < TARGET_COVERAGE && n < MAX_ROUNDS) {
    const r = planRound(have, { ...ROUND_SIZE[p.mode], pool: poolFor(p.mode) });
    const added = [...r.sentences.join(''), ...r.chars].flatMap(keysOf);
    if (added.every((k) => have.has(k))) break;
    added.forEach((k) => have.add(k));
    n++;
  }
  return n;
}

export const serialize = (p: Project) => JSON.stringify(p);

export const fileName = (p: Project) => `${p.name.trim() || 'geulssi'}.geulssi.json`;

export type ParseResult = { ok: true; project: Project } | { ok: false; reason: 'json' | 'format' | 'version' };

export function parseProject(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'json' };
  }
  const o = data as Record<string, unknown> | null;
  if (!isObject(o) || o.format !== FORMAT) return { ok: false, reason: 'format' };
  if (o.version !== VERSION) return { ok: false, reason: 'version' };
  const project = readProject(o);
  return project ? { ok: true, project } : { ok: false, reason: 'format' };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);

function isBitmap(v: unknown): v is string {
  if (!isString(v)) return false;
  try {
    return atob(v).length === BITMAP_BYTES;
  } catch {
    return false;
  }
}

const BITMAP_BYTES = 8192;
const PIECE_KEYS: ReadonlySet<string> = new Set([...ALL_KEYS, ...ASCII_CHARS.map(asciiKey)]);

function readPiece(v: unknown): StoredPiece | null {
  return isObject(v) && isBitmap(v.bitmap) && isString(v.from) ? { bitmap: v.bitmap, from: v.from } : null;
}

function readRound(v: unknown): RoundRecord | null {
  if (!isObject(v)) return null;
  const { n, sentences, chars, coverageBefore, coverageAfter, savedAt } = v;
  if (!isNumber(n) || !isStrings(sentences) || !isStrings(chars) || !isNumber(coverageBefore) || !isNumber(coverageAfter) || !isString(savedAt)) return null;
  return { n, sentences: [...sentences], chars: [...chars], coverageBefore, coverageAfter, savedAt };
}

function readAdjust(v: unknown): Adjust | null {
  if (!isObject(v)) return null;
  const { strength, stroke } = v;
  if (!Number.isInteger(strength) || (strength as number) < 0 || (strength as number) > 100 || typeof stroke !== 'boolean') return null;
  return { strength: strength as number, stroke };
}

function readProject(o: Record<string, unknown>): Project | null {
  const { id, name, mode, createdAt, updatedAt, pieces, rounds } = o;
  if (!isString(id) || !isString(name) || (mode !== 'normal' && mode !== 'kid') || !isString(createdAt) || !isString(updatedAt)) return null;
  if (!isObject(pieces) || !Array.isArray(rounds)) return null;
  const outPieces: Record<string, StoredPiece> = {};
  for (const [key, v] of Object.entries(pieces)) {
    if (!PIECE_KEYS.has(key)) return null;
    const piece = readPiece(v);
    if (!piece) return null;
    outPieces[key] = piece;
  }
  const outRounds: RoundRecord[] = [];
  for (const r of rounds) {
    const round = readRound(r);
    if (!round) return null;
    outRounds.push(round);
  }
  const project: Project = { format: FORMAT, version: VERSION, id, name, mode, createdAt, updatedAt, pieces: outPieces, rounds: outRounds };
  if (o.adjust === undefined) return project;
  const adjust = readAdjust(o.adjust);
  return adjust ? { ...project, adjust } : null;
}

export function importAs(p: Project, existingIds: ReadonlySet<string>, newId: string): Project {
  return existingIds.has(p.id) ? { ...p, id: newId, name: `${p.name} (사본)` } : p;
}
