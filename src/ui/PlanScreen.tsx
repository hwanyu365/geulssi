import { useMemo } from 'preact/hooks';
import { ASCII_TOTAL, asciiCount } from '../latin/ascii';
import type { Round } from '../plan/select';
import { haveKeys, remainingRounds, type Project } from '../project/project';
import { cellsFromRound } from '../draw/cells';
import { leftText, sizeOptions } from './view';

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
}) {
  const { project, plan } = props;
  const have = useMemo(() => haveKeys(project), [project]);
  const options = useMemo(() => sizeOptions(project.mode, have), [project.mode, have]);
  const left = useMemo(() => remainingRounds(project), [project]);
  const ascii = options[props.sizeIndex]?.size === 'ascii';
  const asciiHave = asciiCount(have);
  const cells = cellsFromRound(plan).length;
  const before = Math.round(plan.coverageBefore);
  const after = Math.round(plan.coverageAfter);

  return (
    <div class="plan">
      <section class="plan-main">
        <div class="section-head">
          <h1 class="field-label">오늘 쓸 글자</h1>
          <span class="mono muted">모두 {cells}칸</span>
        </div>
        {plan.sentences.length > 0 && (
          <div class="plan-sentences">
            {plan.sentences.map((s) => (
              <p key={s}>{s}</p>
            ))}
          </div>
        )}
        {plan.chars.length > 0 && (
          <div class="plan-chars">
            <span class="caption">
              {ascii ? '영문·숫자' : '보충 글자'} {plan.chars.length}
              {!ascii && ' · 문장에 없는 받침과 모음을 채워요'}
            </span>
            <div class="char-grid" aria-label={ascii ? '영문·숫자' : '보충 글자'}>
              {plan.chars.map((ch, i) => (
                <span key={`${ch}${i}`}>{ch}</span>
              ))}
            </div>
          </div>
        )}
        <fieldset class="plan-sizes">
          <legend class="field-label">분량</legend>
          <div class="seg">
            {options.map((o, i) => (
              <label key={o.label} class="size">
                <input type="radio" name="size" checked={i === props.sizeIndex} disabled={o.disabled} onChange={() => props.onSize(i)} />
                {o.label} · {o.note ?? `${o.cells}칸`}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <aside class="plan-side">
        {ascii ? (
          <div class="stack-sm">
            <p class="caption">
              영문·숫자 {asciiHave} / {ASCII_TOTAL} → 다 쓰면 {asciiHave + plan.chars.length} / {ASCII_TOTAL}
            </p>
            <div class="pct-change">
              <span class="from">{asciiHave}</span>
              <span aria-hidden="true">→</span>
              <span class="to">{asciiHave + plan.chars.length}</span>
              <small>/ {ASCII_TOTAL}</small>
            </div>
          </div>
        ) : (
          <div class="stack-sm">
            <p class="caption">오늘 다 쓰면 {after}%</p>
            <div class="pct-change" aria-hidden="true">
              <span class="from">{before}%</span>
              <span>→</span>
              <span class="to">{after}%</span>
            </div>
            <div class="goal-bar" role="img" aria-label={`지금 ${before}%, 다 쓰면 ${after}%, 목표 90%`}>
              <span class="goal-next" style={{ width: `${after}%` }} />
              <span style={{ width: `${before}%` }} />
              <i />
            </div>
            <span class="caption">{left === 0 ? leftText(0) : `90%까지 ${leftText(left)}`}</span>
          </div>
        )}

        <fieldset class="way stack-sm">
          <legend class="field-label">어떻게 쓸까요?</legend>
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

        <div class="plan-go">
          <button type="button" class="btn-primary btn-go" onClick={props.onStart} disabled={!cells}>
            쓰기 시작<span aria-hidden="true">→</span>
          </button>
          {project.rounds.length > 0 && (
            <button type="button" class="btn-link" onClick={props.onFont}>
              지금까지 모은 글씨로 폰트 받기
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
