import { useMemo } from 'preact/hooks';
import { ASCII_TOTAL, asciiCount } from '../latin/ascii';
import { haveKeys, remainingRounds, TARGET_COVERAGE, type Project } from '../project/project';

export function SavedScreen(props: { project: Project; before: number; after: number; onFont: () => void; onNext: () => void; onHome: () => void }) {
  const left = useMemo(() => remainingRounds(props.project), [props.project]);
  const ascii = asciiCount(haveKeys(props.project));
  return (
    <section class="saved">
      <h2>{props.project.rounds.length}회차를 저장했어요</h2>
      <p>
        완성도 {props.before}% → {props.after}%
      </p>
      {ascii > 0 && (
        <p>
          영문·숫자 {ascii} / {ASCII_TOTAL}
        </p>
      )}
      <p>{left === 0 ? `${TARGET_COVERAGE}%를 넘었어요` : `${TARGET_COVERAGE}%까지 약 ${left}회 남았어요`}</p>
      <button type="button" onClick={props.onFont}>
        폰트 만들기
      </button>
      <button type="button" onClick={props.onNext}>
        다음 회차 쓰기
      </button>
      <button type="button" onClick={props.onHome}>
        작업 목록
      </button>
    </section>
  );
}
