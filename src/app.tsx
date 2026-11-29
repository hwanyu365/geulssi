import { useEffect, useMemo, useState } from 'preact/hooks';
import { cellsFromRound, type Cell } from './draw/cells';
import { reviewCell, type Review } from './jamo/split';
import { ASCII_TOTAL, asciiCount, planAscii } from './latin/ascii';
import { planRound, type RoundSize } from './plan/select';
import { adjustOf, haveKeys, importAs, withAdjust, newProject, poolFor, projectPieces, ROUND_SIZE, saveRound, type Mode, type Project } from './project/project';
import { openStore, persist, removeFrom, type ProjectStore } from './project/store';
import { FontScreen } from './ui/FontScreen';
import { HomeScreen } from './ui/HomeScreen';
import { PaperScreen } from './ui/PaperScreen';
import { ReviewScreen } from './ui/ReviewScreen';
import { SavedScreen } from './ui/SavedScreen';
import { WriteScreen } from './ui/WriteScreen';

type Screen = 'loading' | 'home' | 'plan' | 'write' | 'paper' | 'review' | 'saved' | 'font';

function sizesFor(mode: Mode): { label: string; size: RoundSize | 'ascii' }[] {
  const base = ROUND_SIZE[mode];
  return [
    { label: '기본', size: base },
    { label: '적게', size: { sentences: 1, chars: Math.max(5, Math.round(Number(base.chars) / 2)) } },
    { label: '많이', size: { sentences: 3, chars: Number(base.chars) + 10 } },
    { label: '한 번에 전부', size: { sentences: base.sentences, chars: 'all' } },
    { label: '영문·숫자', size: 'ascii' },
  ];
}

const byUpdated = (a: Project, b: Project) => b.updatedAt.localeCompare(a.updatedAt);

export function App() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [store, setStore] = useState<ProjectStore | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [sizeIndex, setSizeIndex] = useState(0);
  const [cells, setCells] = useState<Cell[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [source, setSource] = useState<'write' | 'paper'>('write');
  const [saved, setSaved] = useState({ before: 0, after: 0 });
  const [storeError, setStoreError] = useState('');

  useEffect(() => {
    openStore(globalThis.indexedDB)
      .then(async (s) => {
        setStore(s);
        if (s) setProjects((await s.list()).sort(byUpdated));
      })
      .catch(() => setStoreError('저장된 작업을 불러오지 못했어요.'))
      .finally(() => setScreen('home'));
  }, []);

  const banner = storeError && (
    <p role="alert">
      {storeError}{' '}
      <button type="button" onClick={() => setStoreError('')}>
        닫기
      </button>
    </p>
  );

  const keep = async (p: Project) => {
    setProject(p);
    setProjects((list) => [p, ...list.filter((x) => x.id !== p.id)].sort(byUpdated));
    if (store && !(await persist(store, p))) setStoreError('작업을 저장하지 못했어요. 저장 공간이 부족할 수 있어요. 작업 목록에서 내보내기로 파일을 받아 두세요.');
  };

  const sizes = useMemo(() => (project ? sizesFor(project.mode) : []), [project?.mode]);
  const ascii = sizes[sizeIndex]?.size === 'ascii';
  const plan = useMemo(() => {
    if (!project) return null;
    const size = sizes[sizeIndex].size;
    return size === 'ascii' ? planAscii(haveKeys(project)) : planRound(haveKeys(project), { ...size, pool: poolFor(project.mode) });
  }, [project, sizes, sizeIndex]);
  const asciiHave = project ? asciiCount(haveKeys(project)) : 0;

  if (screen === 'loading') return <main>불러오는 중…</main>;

  if (screen === 'home' || !project || !plan) {
    return (
      <main>
        {banner}
        <HomeScreen
          projects={projects}
          stored={store !== null}
          onCreate={async (name, mode) => {
            await keep(newProject({ id: crypto.randomUUID(), name, mode, now: new Date().toISOString() }));
            setSizeIndex(0);
            setScreen('plan');
          }}
          onOpen={(p) => {
            setProject(p);
            setSizeIndex(0);
            setScreen('plan');
          }}
          onImport={(p) => keep(importAs(p, new Set(projects.map((x) => x.id)), crypto.randomUUID()))}
          onDelete={async (p) => {
            const result = await removeFrom(store, projects, p.id);
            setProjects(result.projects);
            if (!result.ok) setStoreError('작업을 지우지 못했어요. 잠시 뒤 다시 시도해 주세요.');
          }}
        />
      </main>
    );
  }

  if (screen === 'write') {
    return (
      <main>
        {banner}
        <h1>화면에 쓰기</h1>
        <WriteScreen
          cells={cells}
          onChange={setCells}
          onDone={() => {
            setReviews(cells.map(reviewCell).filter((r): r is Review => r !== null));
            setScreen('review');
          }}
        />
      </main>
    );
  }

  if (screen === 'paper') {
    return (
      <main>
        {banner}
        <h1>종이에 쓰고 사진 올리기</h1>
        <PaperScreen
          round={plan}
          onDone={(r) => {
            setReviews(r);
            setScreen('review');
          }}
        />
        <button type="button" onClick={() => setScreen('plan')}>
          쓸 내용으로
        </button>
      </main>
    );
  }

  if (screen === 'review') {
    return (
      <main>
        {banner}
        <ReviewScreen
          reviews={reviews}
          onChange={setReviews}
          nextLabel="이번 회차 저장"
          onNext={async () => {
            const result = saveRound(project, plan, reviews, new Date().toISOString());
            await keep(result.project);
            setSaved({ before: result.before, after: result.after });
            setScreen('saved');
          }}
        />
        <button type="button" onClick={() => setScreen(source)}>
          {source === 'paper' ? '사진 다시 올리기' : '다시 쓰기'}
        </button>
      </main>
    );
  }

  if (screen === 'saved') {
    return (
      <main>
        {banner}
        <SavedScreen
          project={project}
          before={saved.before}
          after={saved.after}
          onFont={() => setScreen('font')}
          onNext={() => {
            setSizeIndex(0);
            setScreen('plan');
          }}
          onHome={() => setScreen('home')}
        />
      </main>
    );
  }

  if (screen === 'font') {
    return (
      <main>
        {banner}
        <FontScreen
          pieces={projectPieces(project)}
          round={Math.max(1, project.rounds.length)}
          defaultName={project.name}
          adjust={adjustOf(project)}
          onAdjust={(a) => keep(withAdjust(project, a, new Date().toISOString()))}
        />
        <button type="button" onClick={() => setScreen('home')}>
          작업 목록
        </button>
      </main>
    );
  }

  return (
    <main>
      {banner}
      <h1>{project.name}</h1>
      <p>
        {project.rounds.length + 1}회차 쓸 내용 {project.mode === 'kid' && '(아이 모드)'}
      </p>
      <fieldset>
        <legend>분량</legend>
        {sizes.map((s, i) => (
          <label key={s.label}>
            <input type="radio" name="size" checked={i === sizeIndex} disabled={s.size === 'ascii' && asciiHave === ASCII_TOTAL} onChange={() => setSizeIndex(i)} />
            {s.label}
          </label>
        ))}
      </fieldset>
      {ascii ? (
        <>
          <h2>영문·숫자 {plan.chars.length}자</h2>
          <p>{plan.chars.join(' ')}</p>
          <p>
            영문·숫자 {asciiHave} / {ASCII_TOTAL} → 다 쓰면 {asciiHave + plan.chars.length} / {ASCII_TOTAL}
          </p>
        </>
      ) : (
        <>
          <h2>문장</h2>
          <ol>
            {plan.sentences.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <h2>보충 글자 {plan.chars.length}자</h2>
          <p>{plan.chars.join(' ')}</p>
          <p>
            완성도 {plan.coverageBefore}% → 다 쓰면 {plan.coverageAfter}%
          </p>
        </>
      )}
      <button
        type="button"
        onClick={() => {
          setCells(cellsFromRound(plan));
          setSource('write');
          setScreen('write');
        }}
      >
        화면에 쓰기
      </button>
      <button
        type="button"
        onClick={() => {
          setSource('paper');
          setScreen('paper');
        }}
      >
        종이에 쓰고 사진 올리기
      </button>
      {project.rounds.length > 0 && (
        <button type="button" onClick={() => setScreen('font')}>
          지금까지로 폰트 만들기
        </button>
      )}
      <button type="button" onClick={() => setScreen('home')}>
        작업 목록
      </button>
    </main>
  );
}
