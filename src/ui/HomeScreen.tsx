import { useMemo, useState } from 'preact/hooks';
import type { Piece } from '../jamo/split';
import { fileName, parseProject, projectPieces, remainingRounds, serialize, type Mode, type Project } from '../project/project';
import { Glyph, Specimen } from './Specimen';
import { IconLock, IconMore, IconUpload } from './parts';
import { skinFor } from './skin';
import { commonCounts, glyphGrid } from './glyph';
import { homeView, leftText, projectCard, type StoreNotice } from './view';

const SAMPLE = '다람쥐 헌 쳇바퀴에 타고파';

const REASON: Record<'json' | 'format' | 'version', string> = {
  json: '작업 파일이 아니에요 (JSON 형식이 아님)',
  format: '글씨 작업 파일이 아니거나 내용이 깨졌어요',
  version: '이 앱보다 새 버전에서 만든 작업 파일이라 열 수 없어요',
};

const KIND_NAME = { own: '내 글씨', borrowed: '조각을 빌려 채움', missing: '아직 없음' } as const;

function download(p: Project) {
  const url = URL.createObjectURL(new Blob([serialize(p)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName(p);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CreateCard(props: { onCreate: (name: string, mode: Mode) => void; onCancel?: () => void }) {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<Mode>('normal');
  return (
    <form
      class="create"
      onSubmit={(e) => {
        e.preventDefault();
        props.onCreate(name.trim() || '내 글씨', mode);
      }}
    >
      <h2>새 폰트 만들기</h2>
      <label class="field" for="new-name">
        <span>폰트 이름</span>
        <input id="new-name" class="line-input" value={name} placeholder="예: 지우 글씨" onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      <fieldset class="stack-sm">
        <legend class="field-label">누가 쓰나요?</legend>
        <label class="choice">
          <input type="radio" name="who" checked={mode === 'normal'} onChange={() => setMode('normal')} />
          <span class="choice-text">
            <span class="choice-title">제가 써요</span>
            <span class="choice-desc">문장 2개 + 글자 15자씩 · 다섯 번쯤</span>
          </span>
        </label>
        <label class="choice">
          <input type="radio" name="who" checked={mode === 'kid'} onChange={() => setMode('kid')} />
          <span class="choice-text">
            <span class="choice-title">아이가 써요</span>
            <span class="choice-desc">쉬운 문장으로 짧게 · 열한 번쯤</span>
          </span>
        </label>
      </fieldset>
      <button type="submit" class="btn-primary btn-go">
        첫 회 쓰러 가기<span aria-hidden="true">→</span>
      </button>
      {props.onCancel && (
        <button type="button" class="btn-link" onClick={props.onCancel}>
          닫기
        </button>
      )}
    </form>
  );
}

function ImportButton(props: { onImport: (p: Project) => void; label: string }) {
  const [error, setError] = useState('');
  const onFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const result = parseProject(await file.text());
    if (!result.ok) {
      setError(`${REASON[result.reason]}. 다른 파일을 골라 주세요.`);
      return;
    }
    setError('');
    props.onImport(result.project);
  };
  return (
    <>
      <label class="btn btn-ghost import">
        <IconUpload />
        {props.label}
        <input type="file" class="visually-hidden" accept=".json,application/json" onChange={onFile} />
      </label>
      {error && (
        <p class="banner" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function FirstVisit(props: { onCreate: (name: string, mode: Mode) => void; onImport: (p: Project) => void }) {
  return (
    <>
      <div class="first">
        <section class="first-intro">
          <span class="eyebrow">무료 · 설치 없음 · 가입 없음</span>
          <h1 class="display">
            내 손글씨가
            <br />
            진짜 폰트가 돼요
          </h1>
          <p class="lead">브라우저에 30~40글자씩 몇 번 쓰면, 그 획을 조합해 한글 11,172자와 영문·숫자를 모두 채운 폰트를 만들어요. 받은 파일은 컴퓨터에 설치해 워드·한글·포토샵에서 바로 써요.</p>
          <dl class="stats">
            <div>
              <dt class="stat-num">
                30~40<small> 글자</small>
              </dt>
              <dd>한 번에 쓰는 양</dd>
            </div>
            <div>
              <dt class="stat-num">
                5<small> 번쯤</small>
              </dt>
              <dd>완성도 90%까지</dd>
            </div>
            <div>
              <dt class="stat-num">
                0<small> 바이트</small>
              </dt>
              <dd>기기 밖으로 보내는 글씨</dd>
            </div>
          </dl>
        </section>
        <div class="first-create">
          <CreateCard onCreate={props.onCreate} />
          <ImportButton onImport={props.onImport} label="쓰던 작업 가져오기" />
        </div>
      </div>
      <ol class="how">
        <li>
          <span class="mono">01</span>화면이나 종이에 30~40글자를 써요
        </li>
        <li>
          <span class="mono">02</span>안 쓴 글자는 비슷한 조각을 빌려 채워요
        </li>
        <li>
          <span class="mono">03</span>받은 .otf 를 컴퓨터에 설치해요
        </li>
      </ol>
    </>
  );
}

function WorkRow(props: { project: Project; onOpen: () => void; onDelete: () => void }) {
  const p = props.project;
  const card = projectCard(p, new Date());
  const pct = Math.round(card.coverage);
  const [confirm, setConfirm] = useState(false);
  return (
    <article class="work-row" data-skin={skinFor(p.mode)}>
      <div class="work-row-main">
        <button type="button" class="work-open" onClick={props.onOpen} aria-label={`${p.name} 열기 · ${card.action}`}>
          <span class="work-head">
            <span class="work-name">{p.name}</span>
            <span class="mono">{pct}%</span>
          </span>
          <span class="thin-bar">
            <span style={{ width: `${pct}%` }} />
          </span>
          <span class="caption">
            {card.kid && '아이 · '}
            {p.rounds.length ? `${p.rounds.length}회차` : '아직 쓰지 않음'} · {card.date}
          </span>
        </button>
        <details class="menu">
          <summary aria-label={`${p.name} 더 보기`}>
            <IconMore />
          </summary>
          <div class="menu-list">
            <button type="button" onClick={() => download(p)}>
              파일로 내보내기
            </button>
            <button type="button" class="btn-danger" onClick={() => setConfirm(true)}>
              지우기
            </button>
          </div>
        </details>
      </div>
      {confirm && (
        <div class="banner" role="alert">
          <span>"{p.name}"을 지울까요? 되돌릴 수 없어요.</span>
          <span class="spacer" />
          <button type="button" class="btn-danger" onClick={props.onDelete}>
            지우기
          </button>
          <button type="button" onClick={() => setConfirm(false)}>
            취소
          </button>
        </div>
      )}
    </article>
  );
}

function Glyphs(props: { pieces: ReadonlyMap<string, Piece> }) {
  const grid = useMemo(() => glyphGrid(props.pieces), [props.pieces]);
  const [all, setAll] = useState(false);
  const full = useMemo(() => (all ? { counts: commonCounts(props.pieces), cells: glyphGrid(props.pieces, 2350) } : null), [all, props.pieces]);
  return (
    <section class="work-glyphs" aria-labelledby="glyphs-title">
      <div class="section-head">
        <h2 id="glyphs-title">모은 글자</h2>
        <ul class="legend">
          {(['own', 'borrowed', 'missing'] as const).map((k) => (
            <li key={k}>
              <i class={`swatch ${k}`} />
              {KIND_NAME[k]}
            </li>
          ))}
        </ul>
      </div>
      <div class="glyph-grid">
        {grid.map((g) => (
          <span key={g.ch} data-glyph={g.ch} class={`glyph-cell ${g.kind}`} title={`${g.ch} · ${KIND_NAME[g.kind]}`}>
            {g.kind !== 'missing' && <Glyph ch={g.ch} pieces={props.pieces} />}
          </span>
        ))}
      </div>
      <button type="button" class="btn-link" aria-expanded={all} onClick={() => setAll(!all)}>
        {all ? '접기' : '흔한 글자 2,350자 전체 보기'}
      </button>
      {full && (
        <div class="glyph-all">
          <p class="caption">
            내 글씨 {full.counts.own} · 빌려 채움 {full.counts.borrowed} · 아직 없음 {full.counts.missing}
          </p>
          <div class="glyph-map" aria-hidden="true">
            {full.cells.map((g) => (
              <i key={g.ch} class={`dot ${g.kind}`} title={g.ch} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function HomeScreen(props: {
  projects: Project[];
  notice: StoreNotice;
  onCreate: (name: string, mode: Mode) => void;
  onOpen: (p: Project) => void;
  onImport: (p: Project) => void;
  onDelete: (p: Project) => void;
  onFont: (p: Project) => void;
}) {
  const { projects, notice } = props;
  const view = homeView(projects);
  const [creating, setCreating] = useState(false);
  const hero = view.primary.kind === 'continue' ? view.primary.project : null;
  const pieces = useMemo(() => (hero ? projectPieces(hero) : new Map<string, Piece>()), [hero]);
  const left = useMemo(() => (hero ? remainingRounds(hero) : 0), [hero]);

  const unsaved = notice === 'unsaved' && (
    <p class="banner" role="alert">
      이 창에서는 저장되지 않아요. 끝내기 전에 작업을 파일로 내보내 주세요.
    </p>
  );

  if (!hero) {
    return (
      <>
        {unsaved}
        <FirstVisit onCreate={props.onCreate} onImport={props.onImport} />
      </>
    );
  }

  const card = projectCard(hero, new Date());
  const pct = Math.round(card.coverage);
  return (
    <>
      {unsaved}
      <div class="work">
        <section class="work-hero" aria-label="최근 작업 견본">
          <p class="mono meta">
            <span>N° 01 — {hero.name}</span>
            <span>{hero.rounds.length}회차</span>
            <span>{card.date}</span>
          </p>
          <Specimen text={SAMPLE} pieces={pieces} class="hero-specimen" />
        </section>

        <aside class="work-next">
          <div class="stack-sm">
            <span class="caption">완성도</span>
            <span class="hero-pct">{pct}%</span>
            <div class="goal-bar" role="img" aria-label={`완성도 ${pct}%, 목표 90%`}>
              <span style={{ width: `${pct}%` }} />
              <i />
            </div>
            <span class="mono goal-legend">
              <span>흔한 글자 2,350자 기준</span>
              <span class="accent">90% 목표</span>
            </span>
          </div>
          <div class="stack-sm work-actions">
            <span class="caption">다음 할 일 · {leftText(left)}</span>
            <button type="button" class="btn-primary btn-go" onClick={() => props.onOpen(hero)}>
              {card.action}
              <span aria-hidden="true">→</span>
            </button>
            {hero.rounds.length > 0 && (
              <button type="button" class="btn-outline" onClick={() => props.onFont(hero)}>
                지금 모은 글씨로 폰트 받기
              </button>
            )}
          </div>
        </aside>

        <Glyphs pieces={pieces} />

        <section class="work-list" aria-labelledby="works-title">
          <h2 id="works-title">작업 {projects.length}</h2>
          {projects.map((p) => (
            <WorkRow key={p.id} project={p} onOpen={() => props.onOpen(p)} onDelete={() => props.onDelete(p)} />
          ))}
          {creating ? (
            <CreateCard onCreate={props.onCreate} onCancel={() => setCreating(false)} />
          ) : (
            <button type="button" class="btn-ghost" onClick={() => setCreating(true)}>
              ＋ 새 폰트 만들기
            </button>
          )}
          <ImportButton onImport={props.onImport} label="다른 기기에서 쓰던 작업 가져오기" />
        </section>
      </div>
      <p class="work-foot caption">
        <IconLock />
        글씨와 사진은 이 기기 밖으로 나가지 않아요 · 작업은 이 브라우저에 저장돼요
      </p>
    </>
  );
}
