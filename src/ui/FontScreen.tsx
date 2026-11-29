import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { summarize } from '../font/compose';
import { DEFAULT_NAME, fontNames, type FontMeta } from '../font/build';
import type { BuildMessage } from '../font/font.worker';
import { IDLE, progress } from '../font/progress';
import type { Adjust } from '../adjust/stroke';
import type { Piece } from '../jamo/split';
import { ASCII_TOTAL } from '../latin/ascii';
import { InstallGuide } from './InstallGuide';

const SAMPLE = '닭갈비 맛집 앞에 사람들이 줄을 섰다. 오늘은 비가 와서 우산을 썼어요.';

interface Resources {
  worker?: Worker;
  urls: string[];
  face?: FontFace;
}

function release(r: Resources) {
  r.worker?.terminate();
  r.urls.forEach((u) => URL.revokeObjectURL(u));
  if (r.face) document.fonts.delete(r.face);
  r.worker = undefined;
  r.urls = [];
  r.face = undefined;
}

export function FontScreen(props: { pieces: Map<string, Piece>; round: number; defaultName: string; adjust: Adjust; onAdjust: (a: Adjust) => void }) {
  const summary = useMemo(() => summarize(props.pieces), [props.pieces]);
  const [name, setName] = useState(props.defaultName || DEFAULT_NAME);
  const [author, setAuthor] = useState('');
  const [ofl, setOfl] = useState(false);
  const [text, setText] = useState(SAMPLE);
  const [previewFamily, setPreviewFamily] = useState('');
  const [state, dispatch] = useReducer(progress, IDLE);
  const [postScriptName, setPostScriptName] = useState('');
  const [strength, setStrength] = useState(props.adjust.strength);
  const res = useRef<Resources>({ urls: [] });

  useEffect(() => () => release(res.current), []);

  const commit = (next: Adjust) => {
    props.onAdjust(next);
    if (state.otfUrl) build(next);
  };

  const build = (adjust: Adjust = props.adjust) => {
    release(res.current);
    const meta: FontMeta = { name, author, round: props.round, year: new Date().getFullYear(), ofl };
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
        face
          .load()
          .then(() => {
            document.fonts.add(face);
            res.current.face = face;
            setPreviewFamily(family);
          })
          .catch(() => dispatch({ type: 'previewError' }));
        return;
      }
      const url = URL.createObjectURL(new Blob([new Uint8Array(msg.woff2)], { type: 'font/woff2' }));
      res.current.urls.push(url);
      dispatch({ type: 'woff2', url, ms: msg.ms });
    };
    w.postMessage({ pieces: [...props.pieces.values()], meta, adjust });
  };

  return (
    <section class="font">
      <h2>폰트 만들기</h2>
      <p>
        완성도 {summary.coverage}% · 내 글씨 {summary.own.toLocaleString()}자 · 빌려 채운 글자 {summary.borrowed.toLocaleString()}자 · 영문·숫자 {summary.ascii} / {ASCII_TOTAL}
      </p>
      <label>
        폰트 이름 <input value={name} onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      <label>
        만든 사람 <input value={author} placeholder="비우면 폰트 이름" onInput={(e) => setAuthor(e.currentTarget.value)} />
      </label>
      <label>
        <input type="checkbox" checked={ofl} onChange={(e) => setOfl(e.currentTarget.checked)} /> 누구나 쓰게 허락 (OFL)
      </label>
      <fieldset>
        <legend>보정</legend>
        <label>
          강도 <input type="range" min={0} max={100} step={1} value={strength} disabled={state.busy} onInput={(e) => setStrength(Number(e.currentTarget.value))} onChange={(e) => commit({ ...props.adjust, strength: Number(e.currentTarget.value) })} /> {strength}{' '}
          <small>(0 그대로 ~ 100 반듯하게)</small>
        </label>{' '}
        <label>
          <input type="checkbox" checked={props.adjust.stroke} disabled={state.busy} onChange={(e) => commit({ ...props.adjust, stroke: e.currentTarget.checked })} /> 획 굵기 맞추기
        </label>
      </fieldset>
      <button type="button" onClick={() => build()} disabled={state.busy || summary.own + summary.borrowed + summary.ascii === 0}>
        {state.busy ? '만드는 중…' : '폰트 만들기'}
      </button>
      {state.error && <p role="alert">폰트를 만들지 못했어요: {state.error}. 다시 눌러 주세요.</p>}
      {state.otfUrl && (
        <div class="result">
          <p>
            {state.family} · OTF {((state.otfMs ?? 0) / 1000).toFixed(1)}초
            {state.woff2Ms !== undefined && ` · WOFF2 ${(state.woff2Ms / 1000).toFixed(1)}초`}
          </p>
          {state.previewFailed && <p role="alert">미리보기를 띄우지 못했어요. 내려받은 파일은 그대로 쓸 수 있어요.</p>}
          <textarea rows={2} value={text} onInput={(e) => setText(e.currentTarget.value)} />
          <p class="preview" style={{ fontSize: '40px', fontFamily: previewFamily ? `'${previewFamily}', sans-serif` : 'sans-serif' }}>
            {[...text].map((ch, i) => {
              const kind = /\s/.test(ch) ? 'own' : summary.kindOf(ch);
              const style =
                kind === 'borrowed'
                  ? { textDecoration: 'underline dotted #d1495b' }
                  : kind === 'missing'
                    ? { color: '#aaa', fontFamily: 'sans-serif' }
                    : {};
              return (
                <span key={i} style={style}>
                  {ch}
                </span>
              );
            })}
          </p>
          <p class="legend">점선 밑줄: 빌려 채운 글자 · 회색: 폰트에 없는 글자</p>
          <a href={state.otfUrl} download={`${state.family}.otf`}>
            OTF 받기
          </a>{' '}
          {state.woff2Url ? (
            <a href={state.woff2Url} download={`${state.family}.woff2`}>
              WOFF2 받기
            </a>
          ) : (
            <span>WOFF2 압축 중…</span>
          )}
          <InstallGuide postScriptName={postScriptName} />
        </div>
      )}
    </section>
  );
}
