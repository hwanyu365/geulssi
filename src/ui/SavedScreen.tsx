import { useMemo } from 'preact/hooks';
import { cellsFromRound } from '../draw/cells';
import { ASCII_TOTAL, asciiCount } from '../latin/ascii';
import { haveKeys, projectPieces, remainingRounds, TARGET_COVERAGE, type Project } from '../project/project';
import { Steps } from './parts';
import { Glyph } from './Specimen';
import { leftText, savedPrimary, STEP } from './view';

const WRITTEN_MAX = 20;

export function SavedScreen(props: { project: Project; before: number; after: number; onFont: () => void; onNext: () => void; onHome: () => void }) {
  const { project } = props;
  const left = useMemo(() => remainingRounds(project), [project]);
  const pieces = useMemo(() => projectPieces(project), [project]);
  const written = useMemo(() => {
    const last = project.rounds.at(-1);
    return last ? [...new Set(cellsFromRound(last).map((c) => c.syllable))].slice(0, WRITTEN_MAX) : [];
  }, [project]);
  const ascii = asciiCount(haveKeys(project));
  const primary = savedPrimary(props.after);
  const before = Math.round(props.before);
  const after = Math.round(props.after);
  const font = (cls: string) => (
    <button type="button" class={cls} onClick={props.onFont}>
      {primary === 'font' ? '폰트 받기' : '지금 폰트 받기'}
      {cls.includes('btn-primary') && <span aria-hidden="true">→</span>}
    </button>
  );
  const next = (cls: string) => (
    <button type="button" class={cls} onClick={props.onNext}>
      다음 회차 쓰기
      {cls.includes('btn-primary') && <span aria-hidden="true">→</span>}
    </button>
  );
  return (
    <>
      <div class="saved-steps">
        <Steps now={STEP.saved} />
      </div>
      <div class="saved">
        <section class="saved-main">
          <span class="eyebrow">
            {project.rounds.length}회차 저장 완료 · 모은 조각 {pieces.size}개
          </span>
          <div class="saved-change">
            <span class="from">{before}%</span>
            <span class="arrow" aria-hidden="true">
              →
            </span>
            <span class="saved-after">{after}%</span>
          </div>
          <div class="goal-bar saved-bar" role="img" aria-label={`완성도 ${before}%에서 ${after}%, 목표 ${TARGET_COVERAGE}%`}>
            <span class="goal-next" style={{ width: `${after}%` }} />
            <span style={{ width: `${before}%` }} />
            <i />
          </div>
          <p class="lead">{left === 0 ? `${TARGET_COVERAGE}%를 넘었어요. 이제 폰트로 받아 보세요.` : `${TARGET_COVERAGE}%까지 ${leftText(left)}.`}</p>
          {ascii > 0 && (
            <span class="caption num">
              영문·숫자 {ascii} / {ASCII_TOTAL}
            </span>
          )}
        </section>
        <aside class="saved-actions">
          {primary === 'font' ? font('btn-primary btn-go') : next('btn-primary btn-go')}
          {primary === 'font' ? next('btn-outline') : font('btn-outline')}
          <button type="button" class="btn-link" onClick={props.onHome}>
            오늘은 여기까지
          </button>
          <p class="caption">다음에 이 브라우저로 오면 이어서 쓸 수 있어요. 다른 기기로 옮기려면 작업 목록에서 파일로 내보내 주세요.</p>
        </aside>
      </div>
      {written.length > 0 && (
        <section class="written-wrap" aria-label="이번 회차에 쓴 글자">
          <span class="caption">이번 회차에 쓴 글자</span>
          <div class="written">
            {written.map((ch) => (
              <span key={ch} data-glyph={ch} class="glyph-cell own">
                <Glyph ch={ch} pieces={pieces} />
              </span>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
