import { useEffect, useMemo, useState } from 'preact/hooks';
import { cellsFromRound, type Cell } from './draw/cells';
import { reviewCell, type Review } from './jamo/split';
import { planRound, type RoundSize } from './plan/select';
import { haveKeys, newProject, poolFor, projectPieces, ROUND_SIZE, saveRound, type Mode, type Project } from './project/project';
import { openStore, type ProjectStore } from './project/store';
import { FontScreen } from './ui/FontScreen';
import { HomeScreen } from './ui/HomeScreen';
import { ReviewScreen } from './ui/ReviewScreen';
import { SavedScreen } from './ui/SavedScreen';
import { WriteScreen } from './ui/WriteScreen';

type Screen = 'loading' | 'home' | 'plan' | 'write' | 'review' | 'saved' | 'font';

function sizesFor(mode: Mode): { label: string; size: RoundSize }[] {
  const base = ROUND_SIZE[mode];
  return [
    { label: '기본', size: base },
    { label: '적게', size: { sentences: 1, chars: Math.max(5, Math.round(Number(base.chars) / 2)) } },
    { label: '많이', size: { sentences: 3, chars: Number(base.chars) + 10 } },
    { label: '한 번에 전부', size: { sentences: base.sentences, chars: 'all' } },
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
  const [saved, setSaved] = useState({ before: 0, after: 0 });

  useEffect(() => {
    openStore(globalThis.indexedDB)
      .then(async (s) => {
        setStore(s);
        if (s) setProjects((await s.list()).sort(byUpdated));
      })
      .finally(() => setScreen('home'));
  }, []);

  const keep = async (p: Project) => {
    setProject(p);
    setProjects((list) => [p, ...list.filter((x) => x.id !== p.id)].sort(byUpdated));
    await store?.put(p);
  };

  const sizes = useMemo(() => (project ? sizesFor(project.mode) : []), [project?.mode]);
  const plan = useMemo(
    () => (project ? planRound(haveKeys(project), { ...sizes[sizeIndex].size, pool: poolFor(project.mode) }) : null),
    [project, sizes, sizeIndex],
  );

  if (screen === 'loading') return <main>불러오는 중…</main>;

  if (screen === 'home' || !project || !plan) {
    return (
      <main>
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
          onImport={keep}
          onDelete={async (p) => {
            setProjects((list) => list.filter((x) => x.id !== p.id));
            await store?.remove(p.id);
          }}
        />
      </main>
    );
  }

  if (screen === 'write') {
    return (
      <main>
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

  if (screen === 'review') {
    return (
      <main>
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
        <button type="button" onClick={() => setScreen('write')}>
          다시 쓰기
        </button>
      </main>
    );
  }

  if (screen === 'saved') {
    return (
      <main>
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
        <FontScreen pieces={projectPieces(project)} round={Math.max(1, project.rounds.length)} defaultName={project.name} />
        <button type="button" onClick={() => setScreen('home')}>
          작업 목록
        </button>
      </main>
    );
  }

  return (
    <main>
      <h1>{project.name}</h1>
      <p>
        {project.rounds.length + 1}회차 쓸 내용 {project.mode === 'kid' && '(아이 모드)'}
      </p>
      <fieldset>
        <legend>분량</legend>
        {sizes.map((s, i) => (
          <label key={s.label}>
            <input type="radio" name="size" checked={i === sizeIndex} onChange={() => setSizeIndex(i)} />
            {s.label}
          </label>
        ))}
      </fieldset>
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
      <button
        type="button"
        onClick={() => {
          setCells(cellsFromRound(plan));
          setScreen('write');
        }}
      >
        화면에 쓰기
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
