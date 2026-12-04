import { ROUND_SIZE } from '../project/project';
import { STEP_NAMES } from './view';

const SIZE = ROUND_SIZE.normal;

const STEP_TEXT = [
  `오늘 쓸 문장 ${SIZE.sentences}개와 글자 ${SIZE.chars}자를 받아요. 양은 고를 수 있어요.`,
  '화면에 펜·손가락으로 쓰거나, 종이에 써서 사진을 올려요.',
  '앱이 나누다 헷갈린 칸만 골라 초성·중성·종성을 고쳐요.',
  '모은 글씨 조각이 쌓여 완성도가 올라요. 90%까지 다섯 번쯤 반복해요.',
  '.otf 파일을 받아 컴퓨터·휴대폰에 설치하면 워드·한글에서 바로 써요.',
];
const STEPS = [...STEP_NAMES, '받기·설치'];

function Start(props: { onStart: () => void }) {
  return (
    <button type="button" class="btn-primary btn-go intro-start" onClick={props.onStart}>
      시작하기
      <span aria-hidden="true">→</span>
    </button>
  );
}

export function IntroScreen(props: { onStart: () => void }) {
  return (
    <div class="intro">
      <section class="intro-hero">
        <div class="intro-title">
          <span class="eyebrow">무료 · 설치 없음 · 가입 없음</span>
          <h1 class="display">
            내 손글씨가
            <br />
            진짜 폰트가 돼요
          </h1>
          <p class="lead">브라우저에 30~40글자씩 몇 번 쓰면, 그 획을 조합해 한글 11,172자와 영문·숫자를 채운 폰트를 만들어요. 받은 파일은 컴퓨터에 설치해 워드·한글·포토샵에서 바로 써요.</p>
          <Start onStart={props.onStart} />
        </div>
        <dl class="stats intro-stats">
          <div>
            <dt class="stat-num">
              30~40<small> 글자</small>
            </dt>
            <dd>한 번에 쓰는 양</dd>
          </div>
          <div>
            <dt class="stat-num">
              5<small> 번쯤</small>
            </dt>
            <dd>완성도 90%까지</dd>
          </div>
          <div>
            <dt class="stat-num">
              0<small> 바이트</small>
            </dt>
            <dd>기기 밖으로 보내는 글씨</dd>
          </div>
        </dl>
      </section>

      <section class="intro-section" aria-labelledby="intro-steps-title">
        <h2 id="intro-steps-title" class="caption">이렇게 만들어요</h2>
        <ol class="intro-steps">
          {STEPS.map((name, i) => (
            <li key={name}>
              <span class="mono">{String(i + 1).padStart(2, '0')}</span>
              <h3>{name}</h3>
              <p>{STEP_TEXT[i]}</p>
            </li>
          ))}
        </ol>
      </section>

      <section class="intro-section" aria-labelledby="intro-safe-title">
        <h2 id="intro-safe-title" class="caption">안심하고 써요</h2>
        <ul class="intro-safe">
          <li>
            <h3>글씨는 이 브라우저에만</h3>
            <p>사진 처리·폰트 만들기가 모두 브라우저 안에서 끝나요. 글씨를 서버로 보내지 않아요.</p>
          </li>
          <li>
            <h3>무료, 가입 없음</h3>
            <p>계정 없이 바로 써요. 다른 기기로 옮길 때는 작업을 파일로 내보내요.</p>
          </li>
          <li>
            <h3>폰트는 내 것</h3>
            <p>만든 폰트는 내 것이에요. 다른 사람도 쓰게 할지(OFL)는 받을 때 골라요.</p>
          </li>
        </ul>
      </section>

      <section class="intro-end">
        <p class="caption">데스크톱 Chrome·Edge, 안드로이드 Chrome, iPhone·iPad Safari 에서 써요.</p>
        <Start onStart={props.onStart} />
      </section>
    </div>
  );
}
