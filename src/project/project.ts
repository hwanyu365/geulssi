import { KID_SENTENCES, SENTENCES } from '../data/sentences';
import { coverage } from '../hangul/coverage';
import { keysOf } from '../hangul/jamo';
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
}

export const ROUND_SIZE: Record<Mode, RoundSize> = {
  normal: DEFAULT_ROUND,
  kid: { sentences: 2, chars: 5 },
};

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
  const o = data as Partial<Project> | null;
  if (!o || typeof o !== 'object' || o.format !== FORMAT) return { ok: false, reason: 'format' };
  if (o.version !== VERSION) return { ok: false, reason: 'version' };
  return {
    ok: true,
    project: {
      format: FORMAT,
      version: VERSION,
      id: String(o.id),
      name: String(o.name),
      mode: o.mode === 'kid' ? 'kid' : 'normal',
      createdAt: String(o.createdAt),
      updatedAt: String(o.updatedAt),
      pieces: Object.fromEntries(Object.entries(o.pieces ?? {}).map(([k, v]) => [k, { bitmap: String(v.bitmap), from: String(v.from) }])),
      rounds: (o.rounds ?? []).map((r) => ({
        n: Number(r.n),
        sentences: [...r.sentences].map(String),
        chars: [...r.chars].map(String),
        coverageBefore: Number(r.coverageBefore),
        coverageAfter: Number(r.coverageAfter),
        savedAt: String(r.savedAt),
      })),
    },
  };
}
