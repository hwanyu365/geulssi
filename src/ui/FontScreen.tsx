import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { summarize } from '../font/compose';
import { DEFAULT_NAME, fontNames, type FontMeta } from '../font/build';
import type { BuildMessage } from '../font/font.worker';
import type { Piece } from '../jamo/split';

const ROUND = 1;
const SAMPLE = '닭갈비 맛집 앞에 사람들이 줄을 섰다. 오늘은 비가 와서 우산을 썼어요.';

interface Built {
  family: string;
  otfUrl: string;
  woff2Url?: string;
  otfMs: number;
  woff2Ms?: number;
}

export function FontScreen(props: { pieces: Map<string, Piece> }) {
  const summary = useMemo(() => summarize(props.pieces), [props.pieces]);
  const [name, setName] = useState(DEFAULT_NAME);
  const [author, setAuthor] = useState('');
  const [ofl, setOfl] = useState(false);
  const [text, setText] = useState(SAMPLE);
  const [busy, setBusy] = useState(false);
  const [built, setBuilt] = useState<Built | null>(null);
  const [error, setError] = useState('');
  const worker = useRef<Worker | null>(null);

  useEffect(() => () => worker.current?.terminate(), []);

  const build = () => {
    worker.current?.terminate();
    const w = new Worker(new URL('../font/font.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    const meta: FontMeta = { name, author, round: ROUND, year: new Date().getFullYear(), ofl };
    const family = fontNames(meta).familyName;
    const previewFamily = `geulssi-preview-${Date.now()}`;
    setBusy(true);
    setError('');
    setBuilt(null);
    w.onmessage = async (e: MessageEvent<BuildMessage>) => {
      const msg = e.data;
      if (msg.type === 'error') {
        setError(msg.message);
        setBusy(false);
        return;
      }
      if (msg.type === 'otf') {
        const face = new FontFace(previewFamily, msg.otf);
        await face.load();
        document.fonts.add(face);
        document.documentElement.style.setProperty('--preview-font', `'${previewFamily}'`);
        const otfUrl = URL.createObjectURL(new Blob([msg.otf], { type: 'font/otf' }));
        setBuilt({ family, otfUrl, otfMs: msg.ms });
        return;
      }
      const woff2Url = URL.createObjectURL(new Blob([new Uint8Array(msg.woff2)], { type: 'font/woff2' }));
      setBuilt((b) => (b ? { ...b, woff2Url, woff2Ms: msg.ms } : b));
      setBusy(false);
    };
    w.postMessage({ pieces: [...props.pieces.values()], meta });
  };

  return (
    <section class="font">
      <h2>폰트 만들기</h2>
      <p>
        완성도 {summary.coverage}% · 내 글씨 {summary.own.toLocaleString()}자 · 빌려 채운 글자 {summary.borrowed.toLocaleString()}자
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
      <button type="button" onClick={build} disabled={busy || summary.own + summary.borrowed === 0}>
        {busy ? '만드는 중…' : '폰트 만들기'}
      </button>
      {error && <p role="alert">폰트를 만들지 못했어요: {error}</p>}
      {built && (
        <div class="result">
          <p>
            {built.family} · OTF {(built.otfMs / 1000).toFixed(1)}초
            {built.woff2Ms !== undefined && ` · WOFF2 ${(built.woff2Ms / 1000).toFixed(1)}초`}
          </p>
          <textarea rows={2} value={text} onInput={(e) => setText(e.currentTarget.value)} />
          <p class="preview" style={{ fontSize: '40px', fontFamily: 'var(--preview-font), sans-serif' }}>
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
          <a href={built.otfUrl} download={`${built.family}.otf`}>
            OTF 받기
          </a>{' '}
          {built.woff2Url ? (
            <a href={built.woff2Url} download={`${built.family}.woff2`}>
              WOFF2 받기
            </a>
          ) : (
            <span>WOFF2 압축 중…</span>
          )}
        </div>
      )}
    </section>
  );
}
