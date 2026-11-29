import { describe, expect, it } from 'vitest';
import type { Stroke } from '../../src/draw/cells';
import { rasterize } from '../../src/draw/raster';
import { coverage } from '../../src/hangul/coverage';
import { ALL_KEYS, keysOf } from '../../src/hangul/jamo';
import { discard, reviewCell } from '../../src/jamo/split';
import { KID_SENTENCES } from '../../src/data/sentences';
import { packBitmap, unpackBitmap } from '../../src/project/bitmap';
import {
  DEFAULT_ADJUST,
  adjustOf,
  withAdjust,
  fileName,
  haveKeys,
  importAs,
  newProject,
  parseProject,
  planNext,
  remainingRounds,
  saveRound,
  serialize,
  type Project,
} from '../../src/project/project';

const NOW = '2026-11-29T10:00:00.000Z';
const GA: Stroke[] = [
  [[40, 60], [165, 60], [165, 190]],
  [[170, 30], [170, 226]],
  [[170, 128], [210, 128]],
];
const GA_OTHER: Stroke[] = [
  [[20, 20], [100, 20], [100, 120]],
  [[150, 10], [150, 240]],
  [[150, 128], [200, 128]],
];
const GAK: Stroke[] = [
  [[40, 40], [120, 40], [120, 110]],
  [[170, 20], [170, 140]],
  [[170, 80], [205, 80]],
  [[60, 170], [190, 170], [190, 230]],
];
const fresh = (mode: 'normal' | 'kid' = 'normal') => newProject({ id: 'p1', name: '지우 글씨', mode, now: NOW });
const roundOf = (chars: string[]) => ({ sentences: [], chars });

describe('조각 비트맵 저장 형식', () => {
  it('TC#58 base64 로 묶었다 풀면 같은 비트맵이고 8,192바이트다', () => {
    const bm = rasterize(GA);
    const packed = packBitmap(bm);
    expect(atob(packed).length).toBe(8192);
    expect(unpackBitmap(packed)).toEqual(bm);
  });
});

describe('작업 저장', () => {
  it('TC#26 회차 저장 후 내보냈다 읽으면 같고, 같은 키는 먼저 저장된 조각이 남는다', () => {
    const first = saveRound(fresh(), roundOf(['가']), [reviewCell({ syllable: '가', strokes: GA })!], NOW).project;
    const second = saveRound(first, roundOf(['가']), [reviewCell({ syllable: '가', strokes: GA_OTHER })!], NOW).project;
    expect(second.pieces['c0.0'].bitmap).toBe(first.pieces['c0.0'].bitmap);
    expect(second.rounds.map((r) => r.n)).toEqual([1, 2]);

    const back = parseProject(serialize(second));
    expect(back.ok).toBe(true);
    const p = (back as { ok: true; project: Project }).project;
    expect(p).toEqual(second);
    expect(unpackBitmap(p.pieces['c0.0'].bitmap)).toEqual(rasterize(GA.slice(0, 1)));
  });
});

describe('다음 회차', () => {
  it('TC#28 모은 키만 채우는 글자는 고르지 않고 버린 칸의 키는 다시 채운다', () => {
    const reviews = [reviewCell({ syllable: '가', strokes: GA })!, discard(reviewCell({ syllable: '각', strokes: GAK })!)];
    const p = saveRound(fresh(), roundOf(['가', '각']), reviews, NOW).project;
    const have = haveKeys(p);
    expect(have).toEqual(new Set(keysOf('가')));

    const next = planNext(p);
    for (const ch of next.chars) expect(keysOf(ch).some((k) => !have.has(k))).toBe(true);
    const got = new Set([...next.sentences.join(''), ...next.chars].flatMap(keysOf));
    const lost = keysOf('각').filter((k) => !have.has(k));
    expect(lost.filter((k) => got.has(k)).length).toBeGreaterThan(0);
  });

  it('TC#29 저장 전후 완성도와 남은 예상 회차', () => {
    const saved = saveRound(fresh(), roundOf(['가']), [reviewCell({ syllable: '가', strokes: GA })!], NOW);
    expect(saved.before).toBe(0);
    expect(saved.after).toBe(coverage(new Set(keysOf('가'))));
    expect(saved.project.rounds[0]).toMatchObject({ coverageBefore: 0, coverageAfter: saved.after, savedAt: NOW });

    const r = remainingRounds(fresh());
    const have = new Set<string>();
    let p = fresh();
    for (let i = 0; i < r; i++) {
      expect(coverage(have)).toBeLessThan(90);
      const round = planNext(p);
      for (const ch of [...round.sentences.join(''), ...round.chars]) keysOf(ch).forEach((k) => have.add(k));
      p = { ...p, pieces: Object.fromEntries([...have].map((k) => [k, { bitmap: '', from: '' }])) };
    }
    expect(coverage(have)).toBeGreaterThanOrEqual(90);

    const full = { ...fresh(), pieces: Object.fromEntries([...ALL_KEYS].map((k) => [k, { bitmap: '', from: '' }])) };
    expect(remainingRounds(full)).toBe(0);
  });
});

describe('내보내기·가져오기', () => {
  it('TC#30 파일 이름은 .geulssi.json 으로 끝나고 가져오면 같은 작업이다', () => {
    const p = fresh('kid');
    expect(fileName(p)).toMatch(/\.geulssi\.json$/);
    expect(parseProject(serialize(p))).toEqual({ ok: true, project: p });
  });

  it('TC#31 JSON 이 아니거나 형식·버전이 다르면 가져오지 않는다', () => {
    const p = JSON.parse(serialize(fresh()));
    expect(parseProject('not json')).toEqual({ ok: false, reason: 'json' });
    expect(parseProject(JSON.stringify({ ...p, format: 'other' }))).toEqual({ ok: false, reason: 'format' });
    expect(parseProject(JSON.stringify({ ...p, version: 2 }))).toEqual({ ok: false, reason: 'version' });

    const good = JSON.parse(serialize(saveRound(fresh(), roundOf(['가']), [reviewCell({ syllable: '가', strokes: GA })!], NOW).project));
    const bad = [
      { ...good, id: undefined },
      { ...good, mode: 'adult' },
      { ...good, pieces: null },
      { ...good, pieces: { 'c0.0': null } },
      { ...good, pieces: { 'c0.0': { bitmap: '!!!', from: '가' } } },
      { ...good, pieces: { 'c0.0': { bitmap: btoa('short'), from: '가' } } },
      { ...good, rounds: 'x' },
      { ...good, rounds: [{ ...good.rounds[0], sentences: undefined }] },
      { ...good, rounds: [{ ...good.rounds[0], n: 'one' }] },
    ];
    for (const b of bad) expect(parseProject(JSON.stringify(b))).toEqual({ ok: false, reason: 'format' });
    expect(parseProject(JSON.stringify(good)).ok).toBe(true);

    const piece = JSON.stringify(good.pieces['c0.0']);
    const withKey = (key: string) => JSON.stringify(good).replace('"pieces":{', `"pieces":{${JSON.stringify(key)}:${piece},`);
    for (const key of ['__proto__', 'constructor', 'zz', 'c0.8', 'c19.0', 'a32', 'a127', 'a65.0']) expect(parseProject(withKey(key))).toEqual({ ok: false, reason: 'format' });
    for (const key of ['c18.7', 'j20.3', 'k27.3', 'a33', 'a126']) expect(parseProject(withKey(key)).ok).toBe(true);
  });

  it('TC#59 같은 id 가 있으면 사본으로 가져오고 없으면 그대로 가져온다', () => {
    const p = fresh();
    expect(importAs(p, new Set(['other']), 'new-id')).toEqual(p);
    const copy = importAs(p, new Set([p.id]), 'new-id');
    expect(copy).toEqual({ ...p, id: 'new-id', name: '지우 글씨 (사본)' });
  });

  it('TC#33 작업 파일에는 정한 필드만 있고 획·사진 데이터가 없다', () => {
    const p = saveRound(fresh(), roundOf(['가']), [reviewCell({ syllable: '가', strokes: GA })!], NOW).project;
    const json = JSON.parse(serialize(p));
    expect(Object.keys(json).sort()).toEqual(['createdAt', 'format', 'id', 'mode', 'name', 'pieces', 'rounds', 'updatedAt', 'version']);
    for (const piece of Object.values(json.pieces)) expect(Object.keys(piece as object).sort()).toEqual(['bitmap', 'from']);
    for (const r of json.rounds) expect(Object.keys(r).sort()).toEqual(['chars', 'coverageAfter', 'coverageBefore', 'n', 'savedAt', 'sentences']);
    expect(serialize(p)).not.toMatch(/strokes|photo|image/);
  });
});

describe('아이 모드', () => {
  it('TC#32 쉬운 문장 목록에서 문장 2개와 보충 글자 5자를 고른다', () => {
    const next = planNext(fresh('kid'));
    expect(next.sentences).toHaveLength(2);
    for (const s of next.sentences) expect(KID_SENTENCES).toContain(s);
    expect(next.chars).toHaveLength(5);
  });
});

describe('보정 설정', () => {
  it('TC#37 기본 강도는 일반 40·아이 0 이고 설정이 없는 작업도 같다', () => {
    expect(adjustOf(fresh())).toEqual({ strength: 40, stroke: true });
    expect(adjustOf(fresh('kid'))).toEqual({ strength: 0, stroke: true });
    expect(DEFAULT_ADJUST).toEqual({ normal: { strength: 40, stroke: true }, kid: { strength: 0, stroke: true } });
  });

  it('TC#65 보정 설정은 작업 파일에 저장·복원되고, 모양이 다르면 가져오지 않는다', () => {
    const p = withAdjust(fresh(), { strength: 70, stroke: false }, NOW);
    const back = parseProject(serialize(p));
    expect(back.ok && adjustOf(back.project)).toEqual({ strength: 70, stroke: false });
    expect(parseProject(serialize(fresh())).ok).toBe(true);
    for (const adjust of [{ strength: '40', stroke: true }, { strength: 101, stroke: true }, { strength: 40 }, { strength: 2.5, stroke: true }]) {
      const bad = JSON.stringify({ ...JSON.parse(serialize(fresh())), adjust });
      expect(parseProject(bad)).toEqual({ ok: false, reason: 'format' });
    }
  });
});
