import { useEffect, useMemo, useState } from 'preact/hooks';
import { cellsFromRound, type Cell } from './draw/cells';
import { reviewCell, type Review } from './jamo/split';
import { adjustOf, haveKeys, importAs, withAdjust, newProject, projectPieces, saveRound, type Project } from './project/project';
import { openStore, persist, removeFrom, type ProjectStore } from './project/store';
import { FontScreen } from './ui/FontScreen';
import { HomeScreen } from './ui/HomeScreen';
import { PaperScreen } from './ui/PaperScreen';
import { Steps, TopBar } from './ui/parts';
import { PlanScreen, type WriteWay } from './ui/PlanScreen';
import { ReviewScreen } from './ui/ReviewScreen';
import { SavedScreen } from './ui/SavedScreen';
import { WriteScreen } from './ui/WriteScreen';
import { planFor, sizesFor, STEP } from './ui/view';

type Screen = 'loading' | 'home' | 'plan' | 'write' | 'paper' | 'review' | 'saved' | 'font';

const byUpdated = (a: Project, b: Project) => b.updatedAt.localeCompare(a.updatedAt);

export function App() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [store, setStore] = useState<ProjectStore | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [sizeIndex, setSizeIndex] = useState(0);
  const [cells, setCells] = useState<Cell[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [source, setSource] = useState<WriteWay>('write');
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
    <p class="banner" role="alert">
      {storeError}
      <span class="spacer" />
      <button type="button" onClick={() => setStoreError('')}>
        닫기
      </button>
    </p>
  );

  const keep = async (p: Project) => {
    setProject(p);
    setProjects((list) => [p, ...list.filter((x) => x.id !== p.id)].sort(byUpdated));
    if (store && !(await persist(store, p))) setStoreError('작업을 저장하지 못했어요. 저장 공간이 부족할 수 있어요. 작업 목록에서 파일로 내보내 두세요.');
  };

  const sizes = useMemo(() => (project ? sizesFor(project.mode) : []), [project?.mode]);
  const plan = useMemo(() => (project ? planFor(project.mode, haveKeys(project), sizes[sizeIndex].size) : null), [project, sizes, sizeIndex]);

  if (screen === 'loading') return <main aria-busy="true" />;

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
        <TopBar title="화면에 쓰기" back={{ label: '쓸 내용으로', onClick: () => setScreen('plan') }} />
        <Steps now={STEP.write} />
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
        <TopBar title="종이에 쓰기" back={{ label: '쓸 내용으로', onClick: () => setScreen('plan') }} />
        <Steps now={STEP.paper} />
        <PaperScreen
          round={plan}
          onDone={(r) => {
            setReviews(r);
            setScreen('review');
          }}
        />
      </main>
    );
  }

  if (screen === 'review') {
    return (
      <main>
        {banner}
        <TopBar back={{ label: source === 'paper' ? '사진 다시 올리기' : '다시 쓰기', onClick: () => setScreen(source) }} />
        <Steps now={STEP.review} />
        <ReviewScreen
          reviews={reviews}
          onChange={setReviews}
          nextLabel="오늘 쓴 글씨 저장하기"
          onNext={async () => {
            const result = saveRound(project, plan, reviews, new Date().toISOString());
            await keep(result.project);
            setSaved({ before: result.before, after: result.after });
            setScreen('saved');
          }}
        />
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
        <TopBar title={`${project.name} ${Math.max(1, project.rounds.length)}회차`} back={{ label: '작업 목록으로', onClick: () => setScreen('home') }} />
        <FontScreen
          pieces={projectPieces(project)}
          round={Math.max(1, project.rounds.length)}
          defaultName={project.name}
          adjust={adjustOf(project)}
          onAdjust={(a) => keep(withAdjust(project, a, new Date().toISOString()))}
        />
      </main>
    );
  }

  return (
    <main>
      {banner}
      <PlanScreen
        project={project}
        plan={plan}
        sizeIndex={sizeIndex}
        onSize={setSizeIndex}
        way={source}
        onWay={setSource}
        onStart={() => {
          if (source === 'write') setCells(cellsFromRound(plan));
          setScreen(source);
        }}
        onFont={() => setScreen('font')}
        onHome={() => setScreen('home')}
      />
    </main>
  );
}
