import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { reviewBitmap, type Review } from '../jamo/split';
import { BASELINE, X_HEIGHT, isAscii } from '../latin/ascii';
import { FIDUCIALS, GUIDE, HOLE, PAGE, PAGE_CODE, layoutRound, pageBits, type PaperCell } from '../paper/layout';
import { placePhoto, type PagePhoto, type Slots } from '../paper/slots';
import type { PhotoMessage, PhotoRequest } from '../paper/photo.worker';

const REASON = {
  unclear: '흐리거나 어두워요. 밝은 곳에서 다시 찍어 주세요.',
  corners: '네 모서리 표시가 모두 보이게 다시 찍어 주세요.',
  page: '이번 회차 종이가 아니에요.',
};

const PRINT_CSS = `
.paper-print { display: none; }
@media print {
  @page { size: A4; margin: 0; }
  body * { visibility: hidden; }
  .paper-print, .paper-print * { visibility: visible; }
  .paper-print { display: block; position: absolute; left: 0; top: 0; }
  .paper-page { position: relative; width: ${PAGE.w}mm; height: ${PAGE.h}mm; break-after: page; overflow: hidden; }
}
`;

const CROSS_GUIDE = 'linear-gradient(#e6e6e6, #e6e6e6) center / 0.15mm 100% no-repeat, linear-gradient(#e6e6e6, #e6e6e6) center / 100% 0.15mm no-repeat';
const at = (v: number) => `${(v / 256) * 100}%`;
const ASCII_GUIDE = `linear-gradient(#e6e6e6, #e6e6e6) 0 ${at(X_HEIGHT)} / 100% 0.15mm no-repeat, linear-gradient(#c8dcf5, #c8dcf5) 0 ${at(BASELINE)} / 100% 0.25mm no-repeat`;

const mm = (x: number, y: number, w: number, h: number) => ({ position: 'absolute', left: `${x}mm`, top: `${y}mm`, width: `${w}mm`, height: `${h}mm`, boxSizing: 'border-box' }) as const;

function PrintPage(props: { cells: PaperCell[]; page: number; total: number }) {
  return (
    <div class="paper-page">
      {FIDUCIALS.map((f, i) => (
        <div key={i} style={{ ...mm(f.cx - f.size / 2, f.cy - f.size / 2, f.size, f.size), background: '#000' }}>
          {f.hollow && <div style={{ ...mm((f.size - HOLE) / 2, (f.size - HOLE) / 2, HOLE, HOLE), background: '#fff' }} />}
        </div>
      ))}
      {pageBits(props.page).map((on, b) => (
        <div key={b} style={{ ...mm(PAGE_CODE.x0 + b * (PAGE_CODE.size + PAGE_CODE.gap), PAGE_CODE.y, PAGE_CODE.size, PAGE_CODE.size), background: on ? '#000' : '#fff', border: on ? 'none' : '0.3mm solid #000' }} />
      ))}
      <div style={{ ...mm(...GUIDE), font: '4mm sans-serif', color: '#444' }}>
        {props.page} / {props.total}쪽 · 네모 안에 한 글자씩 쓰고, 네 모서리 표시가 모두 보이게 찍어 주세요.
      </div>
      {props.cells.map((c, i) =>
        c.syllable === ' ' ? null : (
          <div key={i}>
            <div style={{ ...mm(...c.label), font: '3mm sans-serif', color: '#888', textAlign: 'center' }}>{c.syllable}</div>
            <div style={{ ...mm(...c.box), border: '0.25mm solid #bbb', background: isAscii(c.syllable) ? ASCII_GUIDE : CROSS_GUIDE }} />
          </div>
        ),
      )}
    </div>
  );
}

type Status = { name: string; state: 'busy' } | { name: string; state: 'done'; page: number } | { name: string; state: 'fail'; message: string };

export function PaperScreen(props: { round: { sentences: readonly string[]; chars: readonly string[] }; onDone: (reviews: Review[]) => void }) {
  const layout = useMemo(() => layoutRound(props.round), [props.round]);
  const [slots, setSlots] = useState<Slots>({});
  const slotsRef = useRef<Slots>({});
  const [statuses, setStatuses] = useState<Record<number, Status>>({});
  const [pending, setPending] = useState<PagePhoto[]>([]);
  const worker = useRef<Worker | null>(null);
  const nextId = useRef(0);

  const commit = (next: Slots) => {
    slotsRef.current = next;
    setSlots(next);
  };

  useEffect(() => {
    const w = new Worker(new URL('../paper/photo.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (e: MessageEvent<PhotoMessage>) => {
      const msg = e.data;
      if ('error' in msg) {
        setStatuses((s) => ({ ...s, [msg.id]: { name: s[msg.id].name, state: 'fail', message: '사진을 읽지 못했어요.' } }));
        return;
      }
      const r = msg.result;
      if (!r.ok) {
        setStatuses((s) => ({ ...s, [msg.id]: { name: s[msg.id].name, state: 'fail', message: REASON[r.reason] } }));
        return;
      }
      setStatuses((s) => ({ ...s, [msg.id]: { name: s[msg.id].name, state: 'done', page: r.page } }));
      const placed = placePhoto(slotsRef.current, r);
      commit(placed.slots);
      if (placed.duplicate) setPending((p) => [...p, r]);
    };
    return () => w.terminate();
  }, []);

  const upload = (files: FileList | null) => {
    for (const file of files ?? []) {
      const id = nextId.current++;
      setStatuses((s) => ({ ...s, [id]: { name: file.name, state: 'busy' } }));
      worker.current!.postMessage({ id, file, pages: layout.pages } satisfies PhotoRequest);
    }
  };

  const decide = (replace: boolean) => {
    const [first, ...rest] = pending;
    commit(placePhoto(slotsRef.current, first, replace).slots);
    setPending(rest);
  };

  const done = Object.keys(slots).length;
  const finish = () => {
    const reviews: Review[] = [];
    for (const p of Object.keys(slots).map(Number).sort((a, b) => a - b)) {
      for (const c of slots[p].cells) {
        const r = c.bitmap && reviewBitmap(c.syllable, c.bitmap);
        if (r) reviews.push(r);
      }
    }
    props.onDone(reviews);
  };

  const busy = Object.values(statuses).filter((s) => s.state === 'busy').length;
  const failed = Object.entries(statuses).filter((e): e is [string, Extract<Status, { state: 'fail' }>] => e[1].state === 'fail');
  const allDone = done === layout.pages.length;
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <>
      <style>{PRINT_CSS}</style>
      <ol class="paper-steps card">
        <li>
          <span class="paper-step-no">1</span>
          <div class="stack-sm">
            <strong>종이 {layout.pages.length}장을 인쇄해요</strong>
            <button type="button" onClick={() => window.print()}>
              종이 인쇄
            </button>
          </div>
        </li>
        <li>
          <span class="paper-step-no">2</span>
          <strong>네모 안에 한 글자씩 써요</strong>
        </li>
        <li>
          <span class="paper-step-no">3</span>
          <div class="stack-sm">
            <strong>밝은 곳에서 네 모서리가 다 보이게 찍어 올려요</strong>
            <span class="caption">사진은 글씨만 읽고 바로 버려요. 어디에도 올리지 않아요.</span>
          </div>
        </li>
      </ol>
      {layout.overflow.length > 0 && (
        <p class="banner" role="alert">
          7쪽을 넘는 {layout.overflow.length}자는 인쇄하지 않고 다음 회차로 미뤄요.
        </p>
      )}

      <section class="stack-sm" aria-label="쪽마다 사진 상태">
        <div class="row">
          <h2>올린 쪽</h2>
          <span class="spacer" />
          <span class="caption num">
            {layout.pages.length}쪽 중 {done}쪽{busy > 0 && ` · ${busy}장 읽는 중`}
          </span>
        </div>
        <div class="pages">
          {layout.pages.map((_, i) => (
            <div key={i} class={`page${slots[i + 1] ? ' done' : ''}`}>
              <strong>{i + 1}쪽</strong>
              <span>{slots[i + 1] ? '완료' : '비어 있음'}</span>
            </div>
          ))}
        </div>
        {failed.map(([id, s]) => (
          <p key={id} class="banner" role="alert">
            {s.name}: {s.message}
          </p>
        ))}
      </section>

      {pending.length > 0 && (
        <div class="card confirm" role="alertdialog" aria-label="같은 쪽 사진">
          <p>{pending[0].page}쪽 사진이 이미 있어요. 새 사진으로 바꿀까요?</p>
          <div class="row">
            <button type="button" class="btn-primary" onClick={() => decide(true)}>
              바꾸기
            </button>
            <button type="button" onClick={() => decide(false)}>
              그대로 두기
            </button>
          </div>
        </div>
      )}

      <input ref={fileInput} id="paper-photos" type="file" accept="image/*" multiple hidden onChange={(e) => upload((e.target as HTMLInputElement).files)} />
      <div class="actions">
        {allDone ? (
          <button type="button" class="btn-primary" onClick={finish} disabled={pending.length > 0}>
            확인하기
          </button>
        ) : (
          <>
            <button type="button" class="btn-primary" onClick={() => fileInput.current?.click()}>
              사진 올리기
            </button>
            {done > 0 && (
              <button type="button" onClick={finish} disabled={pending.length > 0}>
                올린 쪽만으로 확인하기
              </button>
            )}
          </>
        )}
      </div>
      <div class="paper-print">
        {layout.pages.map((cells, i) => (
          <PrintPage key={i} cells={cells} page={i + 1} total={layout.pages.length} />
        ))}
      </div>
    </>
  );
}
