import { useState } from 'preact/hooks';
import { GUIDES, OS_NAME, checkInstalled, detectOs, type InstallState, type Os, type QueryLocalFonts } from '../install/guide';

const STATE_TEXT: Record<Exclude<InstallState, 'unavailable'>, string> = {
  installed: '설치됨',
  missing: '아직 안 됨',
};

export function InstallGuide(props: { postScriptName: string }) {
  const [os, setOs] = useState<Os>(() => detectOs(navigator.userAgent, navigator.maxTouchPoints));
  const query = (globalThis as { queryLocalFonts?: QueryLocalFonts }).queryLocalFonts;
  const [canCheck, setCanCheck] = useState(query !== undefined);
  const [state, setState] = useState<InstallState | null>(null);
  const guide = GUIDES[os];

  const check = async () => {
    const result = await checkInstalled(query && (() => query.call(globalThis)), props.postScriptName);
    if (result === 'unavailable') setCanCheck(false);
    setState(result);
  };

  return (
    <div class="install">
      <h3>PC 에 설치하기</h3>
      <p>설치에는 OTF 파일을 쓰세요. WOFF2 는 웹 페이지용이에요.</p>
      <p>
        {(Object.keys(OS_NAME) as Os[]).map((o) => (
          <label key={o}>
            <input type="radio" name="os" checked={o === os} onChange={() => setOs(o)} /> {OS_NAME[o]}
          </label>
        ))}
      </p>
      <h4>설치</h4>
      <ol>
        {guide.install.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <h4>제거</h4>
      <ol>
        {guide.remove.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {canCheck && (
        <p>
          <button type="button" onClick={check}>
            설치 여부 확인
          </button>{' '}
          {state && state !== 'unavailable' && <strong>{STATE_TEXT[state]}</strong>}
        </p>
      )}
    </div>
  );
}
