import { useMemo } from 'preact/hooks';
import { ASCII_TOTAL, asciiCount } from '../latin/ascii';
import { haveKeys, remainingRounds, TARGET_COVERAGE, type Project } from '../project/project';
import { Bar, Steps } from './parts';
import { savedPrimary, STEP } from './view';

export function SavedScreen(props: { project: Project; before: number; after: number; onFont: () => void; onNext: () => void; onHome: () => void }) {
  const left = useMemo(() => remainingRounds(props.project), [props.project]);
  const ascii = asciiCount(haveKeys(props.project));
  const primary = savedPrimary(props.after);
  const font = (cls: string) => (
    <button type="button" class={cls} onClick={props.onFont}>
      {primary === 'font' ? '폰트 받기' : '지금까지로 폰트 받아 보기'}
    </button>
  );
  const next = (cls: string) => (
    <button type="button" class={cls} onClick={props.onNext}>
      다음 회차 쓰기
    </button>
  );
  return (
    <>
      <div style={{ paddingTop: '8px' }}>
        <Steps now={STEP.saved} />
      </div>
      <section class="stack" style={{ paddingTop: '32px' }}>
        <h1>{props.project.rounds.length}회차를 저장했어요</h1>
        <div class="card stack-sm">
          <div class="row">
            <span class="small muted">완성도</span>
            <span class="spacer" />
            <strong class="num" style={{ fontSize: '22px' }}>
              {Math.round(props.before)}% → {Math.round(props.after)}%
            </strong>
          </div>
          <Bar now={props.before} next={props.after} goal={TARGET_COVERAGE} label={`완성도 ${Math.round(props.before)}%에서 ${Math.round(props.after)}%`} />
          <div class="row caption">
            <span>{left === 0 ? `${TARGET_COVERAGE}%를 넘었어요. 이제 폰트로 받아 보세요` : `${TARGET_COVERAGE}%까지 약 ${left}번 남았어요`}</span>
            <span class="spacer" />
            <span>목표 {TARGET_COVERAGE}%</span>
          </div>
          {ascii > 0 && (
            <span class="caption num">
              영문·숫자 {ascii} / {ASCII_TOTAL}
            </span>
          )}
        </div>
        <p class="small muted">다음에 이 브라우저로 오면 이어서 쓸 수 있어요. 다른 기기로 옮기려면 작업 목록에서 파일로 내보내 주세요.</p>
      </section>
      <div class="actions">
        {primary === 'font' ? font('btn-primary') : next('btn-primary')}
        {primary === 'font' ? next('') : font('')}
        <button type="button" class="btn-link" onClick={props.onHome}>
          오늘은 여기까지
        </button>
      </div>
    </>
  );
}
