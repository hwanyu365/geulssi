import { useMemo } from 'preact/hooks';
import { ASCII_TOTAL, asciiCount } from '../latin/ascii';
import type { Round } from '../plan/select';
import { haveKeys, remainingRounds, TARGET_COVERAGE, type Project } from '../project/project';
import { cellsFromRound } from '../draw/cells';
import { Ring, Steps, TopBar } from './parts';
import { sizeOptions, STEP } from './view';

export type WriteWay = 'write' | 'paper';

export function PlanScreen(props: {
  project: Project;
  plan: Round;
  sizeIndex: number;
  onSize: (i: number) => void;
  way: WriteWay;
  onWay: (w: WriteWay) => void;
  onStart: () => void;
  onFont: () => void;
  onHome: () => void;
}) {
  const { project, plan } = props;
  const have = useMemo(() => haveKeys(project), [project]);
  const options = useMemo(() => sizeOptions(project.mode, have), [project.mode, have]);
  const left = useMemo(() => remainingRounds(project), [project]);
  const ascii = options[props.sizeIndex]?.size === 'ascii';
  const asciiHave = asciiCount(have);
  const cells = cellsFromRound(plan).length;

  return (
    <>
      <TopBar title={project.name} back={{ label: '작업 목록으로', onClick: props.onHome }} />
      <Steps now={STEP.plan} />

      <section class="card row" style={{ gap: '16px', flexWrap: 'nowrap' }}>
        {ascii ? (
          <>
            <Ring now={(asciiHave / ASCII_TOTAL) * 100} next={((asciiHave + plan.chars.length) / ASCII_TOTAL) * 100} label={`영문·숫자 ${asciiHave}자`} />
            <div class="stack-sm" style={{ gap: '2px' }}>
              <span class="caption">{project.rounds.length + 1}회차 · 영문·숫자</span>
              <strong class="num">
                {asciiHave} / {ASCII_TOTAL} → 다 쓰면 {asciiHave + plan.chars.length} / {ASCII_TOTAL}
              </strong>
            </div>
          </>
        ) : (
          <>
            <Ring now={plan.coverageBefore} next={plan.coverageAfter} label={`완성도 ${Math.round(plan.coverageBefore)}%, 다 쓰면 ${Math.round(plan.coverageAfter)}%`} />
            <div class="stack-sm" style={{ gap: '2px' }}>
              <span class="caption">
                {project.rounds.length + 1}회차{project.mode === 'kid' && ' · 아이'}
              </span>
              <strong class="num">오늘 다 쓰면 {Math.round(plan.coverageAfter)}%</strong>
              <span class="caption">{left === 0 ? `${TARGET_COVERAGE}%를 넘었어요` : `${TARGET_COVERAGE}%까지 약 ${left}번 남았어요`}</span>
            </div>
          </>
        )}
      </section>

      <section class="stack-sm">
        <div class="row">
          <h2>오늘 쓸 글자</h2>
          <span class="spacer" />
          <span class="caption num">모두 {cells}칸</span>
        </div>
        {plan.sentences.length > 0 && (
          <p style={{ fontSize: 'var(--fs-body-lg)', fontWeight: 500, lineHeight: 1.7 }}>
            {plan.sentences.map((s) => (
              <span key={s} style={{ display: 'block' }}>
                {s}
              </span>
            ))}
          </p>
        )}
        {plan.chars.length > 0 && (
          <div class="chips" aria-label={ascii ? '영문·숫자' : '보충 글자'}>
            {plan.chars.map((ch, i) => (
              <span key={`${ch}${i}`} class="chip">
                {ch}
              </span>
            ))}
          </div>
        )}
      </section>

      <fieldset class="stack-sm">
        <legend>분량</legend>
        <div class="sizes">
          {options.map((o, i) => (
            <label key={o.label} class="size">
              <input type="radio" name="size" checked={i === props.sizeIndex} disabled={o.disabled} onChange={() => props.onSize(i)} />
              {o.label} · {o.note ?? `${o.cells}칸`}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset class="stack-sm">
        <legend>어떻게 쓸까요?</legend>
        <label class="choice">
          <input type="radio" name="way" checked={props.way === 'write'} onChange={() => props.onWay('write')} />
          <span class="choice-text">
            <span class="choice-title">화면에 쓰기</span>
            <span class="choice-desc">태블릿 펜이나 손가락으로 한 칸씩</span>
          </span>
        </label>
        <label class="choice">
          <input type="radio" name="way" checked={props.way === 'paper'} onChange={() => props.onWay('paper')} />
          <span class="choice-text">
            <span class="choice-title">종이에 쓰기</span>
            <span class="choice-desc">인쇄해서 쓰고 사진으로 올려요 · 프린터 필요</span>
          </span>
        </label>
      </fieldset>

      <div class="actions">
        <button type="button" class="btn-primary" onClick={props.onStart} disabled={!cells}>
          쓰기 시작
        </button>
        {project.rounds.length > 0 && (
          <button type="button" class="btn-link" onClick={props.onFont}>
            지금까지 모은 글씨로 폰트 받기
          </button>
        )}
      </div>
    </>
  );
}
