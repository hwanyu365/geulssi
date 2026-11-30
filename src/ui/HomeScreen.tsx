import { useState } from 'preact/hooks';
import { fileName, parseProject, serialize, type Mode, type Project } from '../project/project';
import { Bar, IconClock, IconLock, IconMore, IconPen, Logo } from './parts';
import { homeView, projectCard, type StoreNotice } from './view';
import { skinFor, THEME_CHOICES, type ThemeChoice } from './skin';

const REASON: Record<'json' | 'format' | 'version', string> = {
  json: '작업 파일이 아니에요 (JSON 형식이 아님)',
  format: '글씨 작업 파일이 아니거나 내용이 깨졌어요',
  version: '이 앱보다 새 버전에서 만든 작업 파일이라 열 수 없어요',
};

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
      class="card dialog"
      onSubmit={(e) => {
        e.preventDefault();
        props.onCreate(name.trim() || '내 글씨', mode);
      }}
    >
      <h2>새 폰트 만들기</h2>
      <label class="field" for="new-name">
        <span>폰트 이름</span>
        <input id="new-name" value={name} placeholder="예: 지우 글씨" onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      <fieldset class="stack-sm">
        <legend>누가 쓰나요?</legend>
        <label class="choice">
          <input type="radio" name="who" checked={mode === 'normal'} onChange={() => setMode('normal')} />
          <span class="choice-text">
            <span class="choice-title">제가 써요</span>
            <span class="choice-desc">문장 2개와 글자 15자씩, 다섯 번쯤이면 90%</span>
          </span>
        </label>
        <label class="choice">
          <input type="radio" name="who" checked={mode === 'kid'} onChange={() => setMode('kid')} />
          <span class="choice-text">
            <span class="choice-title">아이가 써요</span>
            <span class="choice-desc">쉬운 문장으로 짧게, 열한 번쯤이면 90%</span>
          </span>
        </label>
      </fieldset>
      <div class="row">
        <button type="submit" class="btn-primary">
          시작하기
        </button>
        {props.onCancel && (
          <button type="button" class="btn-link" onClick={props.onCancel}>
            닫기
          </button>
        )}
      </div>
    </form>
  );
}

function ProjectItem(props: { project: Project; onOpen: () => void; onDelete: () => void }) {
  const p = props.project;
  const card = projectCard(p, new Date());
  const [confirm, setConfirm] = useState(false);
  return (
    <article class="card stack-sm" data-skin={skinFor(p.mode)}>
      <div class="project">
        <div class={`project-mark${p.rounds.length ? '' : ' empty'}`}>{p.rounds.length ? p.name.slice(0, 1) : '아직'}</div>
        <div class="project-body">
          <span class="project-name">
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
            {card.kid && <span class="badge">아이</span>}
          </span>
          <Bar now={card.coverage} label={`완성도 ${Math.round(card.coverage)}%`} />
          <span class="caption num">
            완성도 {Math.round(card.coverage)}% · {p.rounds.length}회차 · {card.date}
          </span>
        </div>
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
      <div class="project-actions">
        <button type="button" onClick={props.onOpen}>
          {card.action}
        </button>
      </div>
    </article>
  );
}

const THEME_NAME: Record<ThemeChoice, string> = { system: '기기 설정', light: '라이트', dark: '다크' };

export function HomeScreen(props: {
  projects: Project[];
  notice: StoreNotice;
  theme: ThemeChoice;
  onTheme: (t: ThemeChoice) => void;
  onCreate: (name: string, mode: Mode) => void;
  onOpen: (p: Project) => void;
  onImport: (p: Project) => void;
  onDelete: (p: Project) => void;
}) {
  const { projects, notice } = props;
  const view = homeView(projects);
  const [creating, setCreating] = useState(false);
  const [importError, setImportError] = useState('');

  const onFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const result = parseProject(await file.text());
    if (!result.ok) {
      setImportError(`${REASON[result.reason]}. 다른 파일을 골라 주세요.`);
      return;
    }
    setImportError('');
    props.onImport(result.project);
  };

  const showCreate = creating || view.intro === 'open';
  const primary = view.primary;

  return (
    <>
      <header class="topbar">
        <Logo />
      </header>
      {notice === 'unsaved' && (
        <p class="banner" role="alert">
          이 창에서는 저장되지 않아요. 끝내기 전에 작업을 파일로 내보내 주세요.
        </p>
      )}

      {view.intro === 'open' ? (
        <section class="card intro">
          <h1>
            내 손글씨가
            <br />
            진짜 폰트가 돼요
          </h1>
          <ul class="intro-points">
            <li>
              <IconPen />한 번에 30~40글자만 써요
            </li>
            <li>
              <IconClock />
              다섯 번쯤 쓰면 완성도 90%예요
            </li>
            <li>
              <IconLock />
              글씨는 이 기기 밖으로 나가지 않아요
            </li>
          </ul>
        </section>
      ) : (
        <p class="row small muted">
          <IconLock />
          글씨는 이 기기 밖으로 나가지 않아요
        </p>
      )}

      {showCreate && <CreateCard onCreate={props.onCreate} onCancel={view.intro === 'open' ? undefined : () => setCreating(false)} />}

      {projects.length > 0 && (
        <section class="stack">
          <div class="row">
            <h2>내 폰트</h2>
            <span class="spacer" />
            <span class="caption">{projects.length}개</span>
          </div>
          {projects.map((p) => (
            <ProjectItem key={p.id} project={p} onOpen={() => props.onOpen(p)} onDelete={() => props.onDelete(p)} />
          ))}
        </section>
      )}

      <section class="stack-sm">
        <label class="field" for="import-file">
          <span>다른 기기에서 쓰던 작업 가져오기 (.geulssi.json)</span>
          <input id="import-file" type="file" accept=".json,application/json" onChange={onFile} />
        </label>
        {importError && (
          <p class="banner" role="alert">
            {importError}
          </p>
        )}
        {notice === null && <p class="caption">작업은 이 브라우저에 저장돼요. 브라우저 기록을 지우면 사라지니 가끔 파일로 내보내 두세요.</p>}
      </section>

      <fieldset class="stack-sm">
        <legend>화면</legend>
        <div class="sizes">
          {THEME_CHOICES.map((t) => (
            <label key={t} class="size">
              <input type="radio" name="theme" value={t} checked={props.theme === t} onChange={() => props.onTheme(t)} />
              {THEME_NAME[t]}
            </label>
          ))}
        </div>
      </fieldset>

      {primary.kind === 'continue' && !creating && (
        <div class="actions">
          <button type="button" class="btn-primary" onClick={() => props.onOpen(primary.project)}>
            {primary.project.name} {projectCard(primary.project, new Date()).action}
          </button>
          <button type="button" onClick={() => setCreating(true)}>
            새 폰트 만들기
          </button>
        </div>
      )}
    </>
  );
}
