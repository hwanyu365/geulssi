import { useState } from 'preact/hooks';
import { coverage } from '../hangul/coverage';
import { fileName, haveKeys, parseProject, serialize, type Mode, type Project } from '../project/project';

const REASON: Record<'json' | 'format' | 'version', string> = {
  json: '작업 파일이 아니에요 (JSON 형식이 아님)',
  format: '글씨 작업 파일이 아니거나 내용이 깨졌어요',
  version: '이 앱보다 새 버전에서 만든 작업 파일이라 열 수 없어요',
};

function download(p: Project) {
  const url = URL.createObjectURL(new Blob([serialize(p)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName(p);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function HomeScreen(props: {
  projects: Project[];
  stored: boolean;
  onCreate: (name: string, mode: Mode) => void;
  onOpen: (p: Project) => void;
  onImport: (p: Project) => void;
  onDelete: (p: Project) => void;
}) {
  const { projects, stored } = props;
  const [name, setName] = useState('');
  const [kid, setKid] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [importError, setImportError] = useState('');

  const onFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const result = parseProject(await file.text());
    if (!result.ok) {
      setImportError(REASON[result.reason]);
      return;
    }
    setImportError('');
    props.onImport(result.project);
  };

  return (
    <section class="home">
      <h1>글씨</h1>
      <p>{stored ? '작업은 이 브라우저에 저장돼요. 브라우저 데이터를 지우면 사라지니, 다른 기기로 옮기거나 보관하려면 내보내기를 쓰세요.' : '이 창에서는 저장되지 않아요. 창을 닫기 전에 내보내기로 작업 파일을 받아 두세요.'}</p>

      <h2>새 폰트 만들기</h2>
      <label>
        이름 <input value={name} placeholder="예: 지우 글씨" onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      <label>
        <input type="checkbox" checked={kid} onChange={(e) => setKid(e.currentTarget.checked)} /> 아이 모드 (쉬운 문장, 적은 분량)
      </label>
      <button type="button" onClick={() => props.onCreate(name.trim() || '내 글씨', kid ? 'kid' : 'normal')}>
        시작하기
      </button>

      <h2>내 작업</h2>
      {!projects.length && <p>아직 작업이 없어요.</p>}
      <ul>
        {projects.map((p) => {
          const last = p.rounds.at(-1);
          return (
            <li key={p.id}>
              <strong>{p.name}</strong> {p.mode === 'kid' && '(아이 모드)'} · 완성도 {coverage(haveKeys(p))}% · {p.rounds.length}회차
              {last && ` · ${last.savedAt.slice(0, 10)}`}{' '}
              <button type="button" onClick={() => props.onOpen(p)}>
                이어 쓰기
              </button>
              <button type="button" onClick={() => download(p)}>
                내보내기
              </button>
              {confirmId === p.id ? (
                <>
                  <span> 지울까요? 되돌릴 수 없어요.</span>
                  <button type="button" onClick={() => props.onDelete(p)}>
                    지우기
                  </button>
                  <button type="button" onClick={() => setConfirmId(null)}>
                    취소
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirmId(p.id)}>
                  지우기
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <h2>작업 파일 가져오기</h2>
      <input type="file" accept=".json,application/json" onChange={onFile} />
      {importError && <p role="alert">{importError}</p>}
    </section>
  );
}
