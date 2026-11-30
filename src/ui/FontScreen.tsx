import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { summarize } from '../font/compose';
import { DEFAULT_NAME, fontNames, type FontMeta } from '../font/build';
import type { BuildMessage } from '../font/font.worker';
import { release as releasePreview, watchPreview, type Resources as PreviewResources } from '../font/preview';
import { IDLE, progress } from '../font/progress';
import type { Adjust } from '../adjust/stroke';
import type { Piece } from '../jamo/split';
import { ASCII_TOTAL } from '../latin/ascii';
import { InstallGuide } from './InstallGuide';
import { downloadButtons, lowCoverage } from './view';

const SAMPLE = '닭갈비 맛집 앞에 사람들이 줄을 섰다. 오늘은 비가 와서 우산을 썼어요.';

type Resources = PreviewResources<Worker, FontFace>;
type Info = { name: string; author: string; ofl: boolean };

const release = (r: Resources) => releasePreview(r, document.fonts, (u) => URL.revokeObjectURL(u));

export function FontScreen(props: { pieces: Map<string, Piece>; round: number; defaultName: string; adjust: Adjust; onAdjust: (a: Adjust) => void }) {
  const summary = useMemo(() => summarize(props.pieces), [props.pieces]);
  const [info, setInfo] = useState<Info>({ name: props.defaultName || DEFAULT_NAME, author: '', ofl: false });
  const [text, setText] = useState(SAMPLE);
  const [previewFamily, setPreviewFamily] = useState('');
  const [state, dispatch] = useReducer(progress, IDLE);
  const [postScriptName, setPostScriptName] = useState('');
  const [strength, setStrength] = useState(props.adjust.strength);
  const res = useRef<Resources>({ urls: [] });
  const empty = summary.own + summary.borrowed + summary.ascii === 0;

  const build = (adjust: Adjust = props.adjust, next: Info = info) => {
    if (empty) return;
    release(res.current);
    const meta: FontMeta = { name: next.name, author: next.author, round: props.round, year: new Date().getFullYear(), ofl: next.ofl };
    const family = `geulssi-preview-${Date.now()}`;
    const w = new Worker(new URL('../font/font.worker.ts', import.meta.url), { type: 'module' });
    res.current.worker = w;
    const names = fontNames(meta);
    dispatch({ type: 'start', family: names.familyName });
    setPostScriptName(names.postScriptName);
    setPreviewFamily('');
    w.onerror = (e) => dispatch({ type: 'error', message: e.message || '작업을 시작하지 못했어요' });
    w.onmessage = (e: MessageEvent<BuildMessage>) => {
      const msg = e.data;
      if (msg.type === 'error') {
        dispatch({ type: 'error', message: msg.message });
        return;
      }
      if (msg.type === 'otf') {
        const url = URL.createObjectURL(new Blob([msg.otf], { type: 'font/otf' }));
        res.current.urls.push(url);
        dispatch({ type: 'otf', url, ms: msg.ms });
        const face = new FontFace(family, msg.otf);
        void watchPreview(res.current, w, face, () => face.load(), document.fonts, {
          loaded: () => setPreviewFamily(family),
          failed: () => dispatch({ type: 'previewError' }),
        });
        return;
      }
      const url = URL.createObjectURL(new Blob([new Uint8Array(msg.woff2)], { type: 'font/woff2' }));
      res.current.urls.push(url);
      dispatch({ type: 'woff2', url, ms: msg.ms });
    };
    w.postMessage({ pieces: [...props.pieces.values()], meta, adjust });
  };

  useEffect(() => {
    build();
    return () => release(res.current);
  }, []);

  const commitAdjust = (next: Adjust) => {
    props.onAdjust(next);
    build(next);
  };
  const commitInfo = (next: Info) => {
    setInfo(next);
    build(props.adjust, next);
  };

  const buttons = downloadButtons(state);
  const ready = !!state.otfUrl;

  return (
    <>
      <section class="card stack-sm">
        <label class="field" for="preview-text">
          <span>미리보기 문장</span>
          <input id="preview-text" value={text} onInput={(e) => setText(e.currentTarget.value)} />
        </label>
        {ready && !state.previewFailed ? (
          <p class="preview paper-surface" style={{ fontFamily: previewFamily ? `'${previewFamily}', sans-serif` : 'sans-serif' }}>
            {[...text].map((ch, i) => {
              const kind = /\s/.test(ch) ? 'own' : summary.kindOf(ch);
              return (
                <span key={i} class={kind === 'own' ? undefined : `glyph-${kind}`}>
                  {ch}
                </span>
              );
            })}
          </p>
        ) : state.error ? null : state.previewFailed ? (
          <p class="banner" role="alert">
            미리보기를 띄우지 못했어요. 받은 파일은 그대로 쓸 수 있어요.
          </p>
        ) : (
          <div class="building" role="status">
            <span>{empty ? '아직 모은 글씨가 없어요. 한 회차를 먼저 써 주세요.' : '내 폰트를 만들고 있어요'}</span>
            {!empty && <div class="bar bar-busy" aria-hidden="true"><span /></div>}
          </div>
        )}
        <span class="caption">점선 밑줄: 비슷한 내 글씨로 채운 글자 · 회색: 아직 없는 글자</span>
      </section>

      {state.error && (
        <div class="banner" role="alert">
          <span>폰트를 만들지 못했어요.</span>
          <span class="spacer" />
          <button type="button" onClick={() => build()}>
            다시 시도
          </button>
          <details style={{ flexBasis: '100%' }}>
            <summary>자세히</summary>
            <span class="small">{state.error}</span>
          </details>
        </div>
      )}

      <div class="stats">
        <div class="stat">
          <strong class="num">{Math.round(summary.coverage)}%</strong>
          <span class="caption">완성도</span>
        </div>
        <div class="stat">
          <strong class="num">{summary.own.toLocaleString()}자</strong>
          <span class="caption">내 글씨</span>
        </div>
        <div class="stat">
          <strong class="num">
            {summary.ascii} / {ASCII_TOTAL}
          </strong>
          <span class="caption">영문·숫자</span>
        </div>
      </div>
      {lowCoverage(summary.coverage) && !empty && <p class="small muted">아직은 빌려 채운 글자가 많아요. 몇 번 더 쓰면 더 내 글씨다워져요.</p>}

      <div class="stack-sm">
        {buttons.otf.href ? (
          <a class="btn btn-primary download" href={buttons.otf.href} download={`${state.family}.otf`}>
            <span>{buttons.otf.label}</span>
            <small>설치용 .otf</small>
          </a>
        ) : (
          <button type="button" class="btn-primary download" disabled>
            <span>{buttons.otf.label}</span>
            <small>설치용 .otf</small>
          </button>
        )}
        {buttons.web.href ? (
          <a class="btn" href={buttons.web.href} download={`${state.family}.woff2`}>
            {buttons.web.label} (.woff2)
          </a>
        ) : (
          <button type="button" disabled>
            {buttons.web.label}
          </button>
        )}
      </div>

      <div class="folds card">
        <details class="fold">
          <summary>
            <span>글씨 다듬기</span>
            <span class="caption">강도 {props.adjust.stroke ? props.adjust.strength : '끔'}</span>
          </summary>
          <div class="stack-sm">
            <label class="field" for="adjust-strength">
              <span>
                강도 {strength} · 내 글씨 그대로 0 ↔ 100 반듯하게
              </span>
              <input id="adjust-strength" type="range" min={0} max={100} step={1} value={strength} disabled={state.busy} onInput={(e) => setStrength(Number(e.currentTarget.value))} onChange={(e) => commitAdjust({ ...props.adjust, strength: Number(e.currentTarget.value) })} />
            </label>
            <label>
              <input type="checkbox" checked={props.adjust.stroke} disabled={state.busy} onChange={(e) => commitAdjust({ ...props.adjust, stroke: e.currentTarget.checked })} /> 획 굵기 맞추기
            </label>
          </div>
        </details>
        <details class="fold">
          <summary>
            <span>폰트 정보</span>
            <span class="caption">
              {info.name} · {info.ofl ? '누구나 쓰기' : '나만 쓰기'}
            </span>
          </summary>
          <div class="stack-sm">
            <label class="field" for="font-name">
              <span>폰트 이름 (뒤에 "{props.round}회차"가 붙어요)</span>
              <input id="font-name" value={info.name} onChange={(e) => commitInfo({ ...info, name: e.currentTarget.value })} />
            </label>
            <label class="field" for="font-author">
              <span>만든 사람</span>
              <input id="font-author" value={info.author} placeholder="비우면 폰트 이름" onChange={(e) => commitInfo({ ...info, author: e.currentTarget.value })} />
            </label>
            <label>
              <input type="checkbox" checked={info.ofl} onChange={(e) => commitInfo({ ...info, ofl: e.currentTarget.checked })} /> 다른 사람도 자유롭게 쓰게 허락하기 (OFL)
            </label>
            <span class="caption">안 켜면 나만 쓰는 폰트예요.</span>
          </div>
        </details>
        <details class="fold">
          <summary>
            <span>내 기기에 설치하기</span>
          </summary>
          <InstallGuide postScriptName={postScriptName} />
        </details>
      </div>
    </>
  );
}
