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

  return (
    <div>
      <style>{PRINT_CSS}</style>
      <p>종이 {layout.pages.length}장을 인쇄해 네모 안에 한 글자씩 쓰고, 쪽마다 사진을 찍어 올리세요. 사진은 글씨를 읽은 뒤 버려요.</p>
      {layout.overflow.length > 0 && <p role="alert">7쪽을 넘는 {layout.overflow.length}자는 인쇄하지 않고 다음 회차로 미뤄요.</p>}
      <button type="button" onClick={() => window.print()}>
        종이 인쇄
      </button>
      <p>
        <label>
          사진 고르기 <input type="file" accept="image/*" multiple onChange={(e) => upload((e.target as HTMLInputElement).files)} />
        </label>
      </p>
      <ul>
        {Object.entries(statuses).map(([id, s]) => (
          <li key={id}>
            {s.name}: {s.state === 'busy' ? '처리 중…' : s.state === 'done' ? `${s.page}쪽 완료` : s.message}
          </li>
        ))}
      </ul>
      {pending.length > 0 && (
        <p role="alert">
          {pending[0].page}쪽 사진이 이미 있어요. 새 사진으로 바꿀까요?{' '}
          <button type="button" onClick={() => decide(true)}>
            바꾸기
          </button>{' '}
          <button type="button" onClick={() => decide(false)}>
            두기
          </button>
        </p>
      )}
      <p>
        {layout.pages.length}쪽 중 {done}쪽 올림
      </p>
      <button type="button" onClick={finish} disabled={!done || pending.length > 0}>
        확인하기
      </button>
      <div class="paper-print">
        {layout.pages.map((cells, i) => (
          <PrintPage key={i} cells={cells} page={i + 1} total={layout.pages.length} />
        ))}
      </div>
    </div>
  );
}
