import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { cellsFromRound, type Cell } from './draw/cells';
import { reviewCell, type Review } from './jamo/split';
import { cellsFromReviews, makeDraft, parseDraft, resumable, resumeState, type Draft } from './project/draft';
import { adjustOf, haveKeys, importAs, withAdjust, newProject, projectPieces, saveRound, type Project } from './project/project';
import { openStore, persist, removeFrom, type ProjectStore } from './project/store';
import { browserStorage, chooseTheme, readTheme, skinFor, type ThemeChoice } from './ui/skin';
import { FontScreen } from './ui/FontScreen';
import { InstallScreen } from './ui/InstallScreen';
import { IntroScreen } from './ui/IntroScreen';
import { HomeScreen } from './ui/HomeScreen';
import { PaperScreen } from './ui/PaperScreen';
import { AppHeader, type HeaderPlace } from './ui/AppHeader';
import { ClosedBanner, RoundBar } from './ui/parts';
import { PlanScreen, type WriteWay } from './ui/PlanScreen';
import { ReviewScreen } from './ui/ReviewScreen';
import { SavedScreen } from './ui/SavedScreen';
import { WriteScreen } from './ui/WriteScreen';
import { firstScreen, fontTarget, historyStep, planFor, screenForHash, sizesFor, STEP, storeNotice } from './ui/view';

type Screen = 'loading' | 'intro' | 'home' | 'plan' | 'write' | 'paper' | 'review' | 'saved' | 'font' | 'install';
type RoundText = { sentences: string[]; chars: string[] };

const byUpdated = (a: Project, b: Project) => b.updatedAt.localeCompare(a.updatedAt);
const reviewsOf = (cells: readonly Cell[]) => cells.map(reviewCell).filter((r): r is Review => r !== null);

export function App() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [store, setStore] = useState<ProjectStore | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [sizeIndex, setSizeIndex] = useState(0);
  const [round, setRound] = useState<RoundText | null>(null);
  const [cells, setCells] = useState<Cell[]>([]);
  const [index, setIndex] = useState(0);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [source, setSource] = useState<WriteWay>('write');
  const [saved, setSaved] = useState({ before: 0, after: 0 });
  const [storeError, setStoreError] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [quitting, setQuitting] = useState(false);
  const [reviewCount, setReviewCount] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [closed, setClosed] = useState(false);
  const [theme, setTheme] = useState<ThemeChoice>(() => readTheme(browserStorage()));

  useEffect(() => {
    openStore(globalThis.indexedDB, {
      onBlocked: () => setBlocked(true),
      onClosed: () => {
        setStore(null);
        setClosed(true);
      },
    })
      .then(async (s) => {
        setStore(s);
        const list = s ? (await s.list()).sort(byUpdated) : [];
        setProjects(list);
        return list.length > 0;
      })
      .catch(() => {
        setStoreError('저장된 작업을 불러오지 못했어요.');
        return false;
      })
      .then((has) => setScreen(firstScreen(has, location.hash)));
  }, []);

  const shown = useRef<Screen | null>(null);
  useEffect(() => {
    if (screen === 'loading') return;
    const step = historyStep(shown.current, screen, location.hash);
    shown.current = screen;
    if (!step) return;
    const url = step.hash || location.pathname + location.search;
    if (step.mode === 'push') history.pushState(null, '', url);
    else history.replaceState(null, '', url);
  }, [screen]);

  useEffect(() => {
    const onPop = () => setScreen((s) => (s === 'loading' ? s : screenForHash(location.hash, s)));
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  const keep = async (p: Project) => {
    setProject(p);
    setProjects((list) => [p, ...list.filter((x) => x.id !== p.id)].sort(byUpdated));
    if (store && !(await persist(store, p))) setStoreError('작업을 저장하지 못했어요. 저장 공간이 부족할 수 있어요. 작업 목록에서 파일로 내보내 두세요.');
  };

  const stash = (stage: Draft['stage'], c: readonly Cell[], i: number) => {
    if (!store || !project || !round) return;
    store.putDraft(makeDraft({ project, round, source, stage, index: i, cells: c, now: new Date().toISOString() })).catch(() => {});
  };
  const dropDraft = (p: Project) => {
    setDraft(null);
    store?.removeDraft(p.id).catch(() => setStoreError('쓰던 글씨를 지우지 못했어요. 작업을 다시 열면 이어 쓰기가 다시 나올 수 있어요.'));
  };

  const open = async (p: Project) => {
    setProject(p);
    setSizeIndex(0);
    setRound(null);
    setQuitting(false);
    setDraft(null);
    setScreen('plan');
    const found = parseDraft(await store?.getDraft(p.id).catch(() => undefined));
    if (found && resumable(found, p)) setDraft(found);
    else if (found) store?.removeDraft(p.id).catch(() => {});
  };

  const resume = (d: Draft) => {
    const next = resumeState(d);
    setRound(d.round);
    setSource(d.source);
    setDraft(null);
    setCells(next.cells);
    setIndex(next.index);
    setReviews(next.reviews);
    setScreen(next.screen);
  };

  const sizes = useMemo(() => (project ? sizesFor(project.mode) : []), [project?.mode]);
  const plan = useMemo(() => (project ? planFor(project.mode, haveKeys(project), sizes[sizeIndex].size) : null), [project, sizes, sizeIndex]);

  const notice = storeNotice({ opened: store !== null, closed });
  const banner = (
    <>
      {notice === 'closed' && <ClosedBanner onReload={() => location.reload()} />}
      {storeError && (
        <p class="banner" role="alert">
          {storeError}
          <span class="spacer" />
          <button type="button" onClick={() => setStoreError('')}>
            닫기
          </button>
        </p>
      )}
    </>
  );

  const header = (current: HeaderPlace) => (
    <AppHeader
      current={current}
      canFont={fontTarget(projects) !== null}
      theme={theme}
      onHome={() => setScreen('home')}
      onFont={() => {
        const target = fontTarget(projects);
        if (!target) return;
        setProject(target);
        setScreen('font');
      }}
      onInstall={() => setScreen('install')}
      onIntro={() => setScreen('intro')}
      onTheme={(t) => {
        chooseTheme(document.documentElement, browserStorage(), t);
        setTheme(t);
      }}
    />
  );

  if (screen === 'loading')
    return (
      <main aria-busy="true">
        {blocked && (
          <p class="banner" role="status">
            글씨가 다른 탭에서 열려 있어요. 그 탭을 닫으면 자동으로 이어서 열어요.
          </p>
        )}
      </main>
    );

  if (screen === 'intro') {
    return (
      <>
        {header('intro')}
        <main class="wide">
          {banner}
          <IntroScreen onStart={() => setScreen('home')} />
        </main>
      </>
    );
  }

  if (screen === 'install') {
    return (
      <>
        {header('install')}
        <main class="wide">
          {banner}
          <InstallScreen />
        </main>
      </>
    );
  }

  if (screen === 'home' || !project || !plan) {
    return (
      <>
        {header('home')}
        <main class="wide">
          {banner}
          <HomeScreen
            projects={projects}
            notice={notice}
            onFont={(p) => {
              setProject(p);
              setScreen('font');
            }}
            onCreate={async (name, mode) => {
              const p = newProject({ id: crypto.randomUUID(), name, mode, now: new Date().toISOString() });
              await keep(p);
              open(p);
            }}
            onOpen={open}
            onImport={(p) => keep(importAs(p, new Set(projects.map((x) => x.id)), crypto.randomUUID()))}
            onDelete={async (p) => {
              const result = await removeFrom(store, projects, p.id);
              setProjects(result.projects);
              if (result.ok) store?.removeDraft(p.id).catch(() => {});
              else setStoreError('작업을 지우지 못했어요. 잠시 뒤 다시 시도해 주세요.');
            }}
          />
        </main>
      </>
    );
  }

  const active = round ?? plan;
  const skin = skinFor(project.mode);
  const toPlan = () => {
    setQuitting(false);
    setRound(null);
    setScreen('plan');
  };
  const roundNo = project.rounds.length + 1;
  const roundBar = (step: number, count?: string) => <RoundBar exit={{ label: '그만두기', close: true, onClick: () => setQuitting(true) }} name={project.name} round={roundNo} step={step} count={count} />;
  const quitConfirm = (
    <>
      {quitting && (
        <div class="card confirm" role="alertdialog" aria-label="그만두기 확인">
          <p>그만두면 이번에 쓴 글씨가 사라져요.</p>
          <div class="row">
            <button type="button" class="btn-primary" onClick={() => setQuitting(false)}>
              계속 쓰기
            </button>
            <button
              type="button"
              class="btn-danger"
              onClick={() => {
                dropDraft(project);
                toPlan();
              }}
            >
              그만두기
            </button>
          </div>
        </div>
      )}
    </>
  );

  if (screen === 'write') {
    return (
      <>
        {roundBar(STEP.write, `${index + 1} / ${cells.length} 칸`)}
        <main class="wide" data-skin={skin}>
          {banner}
          {quitConfirm}
          <WriteScreen
            cells={cells}
            round={active}
            index={index}
            onIndex={(i) => {
              setIndex(i);
              stash('write', cells, i);
            }}
            onChange={(c) => {
              setCells(c);
              stash('write', c, index);
            }}
            onDone={() => {
              stash('review', cells, index);
              setReviews(reviewsOf(cells));
              setScreen('review');
            }}
          />
        </main>
      </>
    );
  }

  if (screen === 'paper') {
    return (
      <>
        {roundBar(STEP.paper)}
        <main data-skin={skin}>
          {banner}
          {quitConfirm}
          <PaperScreen
            round={active}
            onDone={(r) => {
              stash('review', cellsFromReviews(r), 0);
              setReviews(r);
              setScreen('review');
            }}
          />
        </main>
      </>
    );
  }

  if (screen === 'review') {
    return (
      <>
        {roundBar(STEP.review, reviewCount)}
        <main class="wide" data-skin={skin}>
          {banner}
          {quitConfirm}
          <ReviewScreen
            reviews={reviews}
            onChange={setReviews}
            onProgress={setReviewCount}
            back={{ label: source === 'paper' ? '사진 다시 올리기' : '다시 쓰기', onClick: () => setScreen(source) }}
            nextLabel="오늘 쓴 글씨 저장하기"
            onNext={async () => {
              const result = saveRound(project, active, reviews, new Date().toISOString());
              await keep(result.project);
              dropDraft(project);
              setRound(null);
              setSaved({ before: result.before, after: result.after });
              setScreen('saved');
            }}
          />
        </main>
      </>
    );
  }

  if (screen === 'saved') {
    return (
      <>
        {header(null)}
        <main class="wide" data-skin={skin}>
          {banner}
          <SavedScreen
            project={project}
            before={saved.before}
            after={saved.after}
            onFont={() => setScreen('font')}
            onNext={() => open(project)}
            onHome={() => setScreen('home')}
          />
        </main>
      </>
    );
  }

  if (screen === 'font') {
    return (
      <>
        {header('font')}
        <main class="wide" data-skin={skin}>
          {banner}
          <FontScreen
            pieces={projectPieces(project)}
            round={Math.max(1, project.rounds.length)}
            defaultName={project.name}
            adjust={adjustOf(project)}
            onAdjust={(a) => keep(withAdjust(project, a, new Date().toISOString()))}
          />
        </main>
      </>
    );
  }

  const written = draft ? draft.cells.filter((c) => c.bitmap).length : 0;
  return (
    <>
      <RoundBar exit={{ label: '작업 목록으로', onClick: () => setScreen('home') }} name={project.name} round={roundNo} step={STEP.plan} />
      <main class="wide" data-skin={skin}>
        {banner}
        {draft && (
          <div class="card confirm" role="status">
            <p>
              <strong>쓰던 {draft.roundNo}회차가 있어요.</strong> {draft.cells.length}칸 중 {written}칸을 썼어요.
            </p>
            <div class="row">
              <button type="button" class="btn-primary" onClick={() => resume(draft)}>
                이어 쓰기
              </button>
              <button type="button" onClick={() => dropDraft(project)}>
                지우고 새로 쓰기
              </button>
            </div>
          </div>
        )}
        <PlanScreen
          project={project}
          plan={plan}
          sizeIndex={sizeIndex}
          onSize={setSizeIndex}
          way={source}
          onWay={setSource}
          onStart={() => {
            if (draft) dropDraft(project);
            setRound({ sentences: [...plan.sentences], chars: [...plan.chars] });
            if (source === 'write') {
              setCells(cellsFromRound(plan));
              setIndex(0);
            }
            setScreen(source);
          }}
          onFont={() => setScreen('font')}
        />
      </main>
    </>
  );
}
