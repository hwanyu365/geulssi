import { useState } from 'preact/hooks';
import { GUIDES, OS_NAME, afterCheck, checkInstalled, detectOs, initialCheck, type InstallState, type Os, type QueryLocalFonts } from '../install/guide';

const STATE_TEXT: Record<Exclude<InstallState, 'unavailable'>, string> = {
  installed: '설치됨',
  missing: '아직 안 됨',
};

export function InstallGuide(props: { postScriptName?: string }) {
  const [os, setOs] = useState<Os>(() => detectOs(navigator.userAgent, navigator.maxTouchPoints));
  const query = (globalThis as { queryLocalFonts?: QueryLocalFonts }).queryLocalFonts;
  const [view, setView] = useState(() => initialCheck(query));
  const guide = GUIDES[os];
  const name = props.postScriptName;

  const check = async () => {
    if (!name) return;
    setView(afterCheck(await checkInstalled(query && (() => query.call(globalThis)), name)));
  };

  return (
    <div class="install">
      <p>설치에는 .otf 파일을 쓰세요. .woff2 는 웹 페이지용이에요.</p>
      <fieldset class="os-pick">
        <legend>운영체제</legend>
        {(Object.keys(OS_NAME) as Os[]).map((o) => (
          <label key={o}>
            <input type="radio" name="os" checked={o === os} onChange={() => setOs(o)} /> {OS_NAME[o]}
          </label>
        ))}
      </fieldset>
      <div class="install-steps">
        <section>
          <h4>설치</h4>
          <ol>
            {guide.install.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
        <section>
          <h4>제거</h4>
          <ol>
            {guide.remove.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
      </div>
      {name && view.canCheck && (
        <p class="install-check">
          <button type="button" onClick={check}>
            설치 여부 확인
          </button>
          {view.state && <strong>{STATE_TEXT[view.state]}</strong>}
        </p>
      )}
    </div>
  );
}
