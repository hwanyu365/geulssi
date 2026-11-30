import { useEffect, useRef, useState } from 'preact/hooks';
import { CELL_SIZE, STROKE_WIDTH } from '../draw/raster';
import { canProceed, collectPieces, discard, setRole, type Piece, type Review, type Role } from '../jamo/split';
import { isAscii } from '../latin/ascii';
import { buildQueue, canAdvance, checkStatus, JAMO, jamoParts, pieceSource, restore, ROLE_NAME, undoable } from '../review/flow';
import { IconBack } from './parts';
import { hexRgb, useCanvasColors } from './skin';

const ROLE_VAR: Record<Role, string> = { cho: 'var(--jamo-cho)', jung: 'var(--jamo-jung)', jong: 'var(--jamo-jong)' };
const ROLE_SHORT: Record<Role, string> = { cho: '초', jung: '중', jong: '종' };

function groupName(key: string): string {
  if (key[0] === 'a') return '영문·숫자';
  const role = key[0] as keyof typeof JAMO;
  return JAMO[role][Number(key.slice(1).split('.')[0])];
}

function boxOf(points: readonly [number, number][]) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys)];
}

function Drawing(props: { review: Review; onPick: (i: number) => void }) {
  const { review } = props;
  const ref = useRef<HTMLCanvasElement>(null);
  const masks = review.masks;
  const color = useCanvasColors(ref);

  useEffect(() => {
    if (!masks || !ref.current || !color) return;
    const ctx = ref.current.getContext('2d')!;
    const img = ctx.createImageData(CELL_SIZE, CELL_SIZE);
    const paper = [...hexRgb(color.paper), 255];
    for (let i = 0; i < CELL_SIZE * CELL_SIZE; i++) img.data.set(paper, i * 4);
    masks.forEach((m, s) => {
      const rgb = hexRgb(color[review.roles[s]]);
      m.forEach((v, i) => v && img.data.set(rgb, i * 4));
    });
    ctx.putImageData(img, 0, 0);
  }, [review, color]);

  const pickMask = (e: MouseEvent) => {
    const rect = ref.current!.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * CELL_SIZE);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * CELL_SIZE);
    let best = -1;
    let bestD = 12;
    masks!.forEach((m, s) => {
      for (let dy = -bestD; dy <= bestD; dy++) {
        for (let dx = -bestD; dx <= bestD; dx++) {
          const px = x + dx;
          const py = y + dy;
          const d = Math.hypot(dx, dy);
          if (d < bestD && px >= 0 && py >= 0 && px < CELL_SIZE && py < CELL_SIZE && m[py * CELL_SIZE + px]) {
            best = s;
            bestD = d;
          }
        }
      }
    });
    if (best >= 0) props.onPick(best);
  };

  const labels = review.strokes.map((s, i) => {
    const [x, y] = boxOf(s);
    return { i, x: Math.max(0, x - 14), y: Math.max(12, y - 4), role: review.roles[i] };
  });

  return (
    <div class="check-drawing paper-surface">
      {masks ? (
        <canvas ref={ref} width={CELL_SIZE} height={CELL_SIZE} onClick={pickMask} aria-label={`${review.syllable} 글씨 덩어리`} />
      ) : (
        <svg viewBox={`0 0 ${CELL_SIZE} ${CELL_SIZE}`} role="img" aria-label={`${review.syllable} 획`}>
          {review.strokes.map((s, i) => (
            <polyline
              key={i}
              points={s.map((p) => p.join(',')).join(' ')}
              fill="none"
              stroke-width={STROKE_WIDTH * 1.6}
              stroke-linecap="round"
              stroke-linejoin="round"
              style={{ cursor: 'pointer', stroke: ROLE_VAR[review.roles[i]] }}
              onClick={() => props.onPick(i)}
            />
          ))}
          {labels.map((l) => (
            <text key={l.i} x={l.x} y={l.y} font-size="13" font-weight="700" style={{ fill: ROLE_VAR[l.role] }}>
              {ROLE_SHORT[l.role]}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
}

function statusText(r: Review): { ok: boolean; text: string } {
  if (r.discarded) return { ok: true, text: '버린 칸이에요. 다음 회차에 다시 나와요.' };
  const s = checkStatus(r);
  if (s.kind === 'ok') return { ok: true, text: '맞아요' };
  if (s.kind === 'extra') return { ok: false, text: '받침이 없는 글자예요. 종성으로 칠한 획을 다른 역할로 바꿔 주세요.' };
  return { ok: false, text: s.role === 'jong' ? '아직 받침(종성)이 없어요.' : `아직 ${ROLE_NAME[s.role]}이 없어요.` };
}

function ReviewCard(props: { review: Review; brush: Role; onBrush: (r: Role) => void; onChange: (r: Review) => void; onDiscard: () => void }) {
  const { review, brush } = props;
  const parts = jamoParts(review.syllable);
  const status = statusText(review);
  return (
    <section class="check">
      <div class="check-head">
        <span class="check-syllable">{review.syllable}</span>
        {parts.length > 0 && <span class="muted">=</span>}
        <div class="check-roles" role="group" aria-label="칠할 역할">
          {parts.map((p) => (
            <button
              key={p.role}
              type="button"
              class={`role-btn role-${p.role}`}
              aria-pressed={brush === p.role}
              onClick={() => props.onBrush(p.role)}
            >
              {ROLE_SHORT[p.role]} {p.jamo}
            </button>
          ))}
        </div>
      </div>
      <Drawing review={review} onPick={(i) => !isAscii(review.syllable) && props.onChange(setRole(review, i, brush))} />
      <p class={`check-status${status.ok ? ' ok' : ''}`} role="status">
        {status.ok && !review.discarded ? '✓ ' : ''}
        {status.text}
      </p>
      {!review.discarded && (
        <button type="button" class="btn-danger" onClick={props.onDiscard}>
          이 칸 버리기
        </button>
      )}
    </section>
  );
}

function PieceThumb(props: { piece: Piece; onOpen: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const color = useCanvasColors(ref);
  useEffect(() => {
    if (!color) return;
    const ctx = ref.current!.getContext('2d')!;
    const ink = [...hexRgb(color.ink), 255];
    const paper = [...hexRgb(color.paper), 255];
    const img = ctx.createImageData(CELL_SIZE, CELL_SIZE);
    props.piece.bitmap.forEach((v, i) => img.data.set(v ? ink : paper, i * 4));
    ctx.putImageData(img, 0, 0);
  }, [props.piece, color]);
  return (
    <button type="button" class="piece" onClick={props.onOpen} aria-label={`${props.piece.from}에서 떼어 낸 조각 열기`}>
      <canvas ref={ref} width={CELL_SIZE} height={CELL_SIZE} />
    </button>
  );
}

function Pieces(props: { reviews: Review[]; onOpen: (i: number) => void }) {
  const pieces = [...collectPieces(props.reviews).values()];
  const groups = new Map<string, Piece[]>();
  for (const p of pieces) groups.set(groupName(p.key), [...(groups.get(groupName(p.key)) ?? []), p]);
  const [open] = useState(() => globalThis.matchMedia?.('(min-width: 1024px)').matches ?? false);
  if (!pieces.length) return null;
  return (
    <details class="pieces" open={open}>
      <summary>모은 글씨 조각 {pieces.length}</summary>
      <p class="caption">조각을 누르면 그 칸을 다시 열어 고쳐요</p>
      {[...groups.entries()].map(([name, list]) => (
        <div key={name} class="piece-group">
          <span class="piece-name">{name}</span>
          <div class="piece-grid">
            {list.map((p) => (
              <PieceThumb
                key={p.key}
                piece={p}
                onOpen={() => {
                  const i = pieceSource(props.reviews, p);
                  if (i >= 0) props.onOpen(i);
                }}
              />
            ))}
          </div>
        </div>
      ))}
    </details>
  );
}

function listStatus(r: Review): { text: string; tone: 'ok' | 'need' } {
  if (r.discarded) return { text: '버린 칸', tone: 'ok' };
  const s = checkStatus(r);
  if (s.kind === 'ok') return { text: '맞아요', tone: 'ok' };
  if (s.kind === 'extra') return { text: '받침이 남아요', tone: 'need' };
  return { text: s.role === 'jong' ? '받침이 없어요' : `${ROLE_NAME[s.role]}이 없어요`, tone: 'need' };
}

export function ReviewScreen(props: { reviews: Review[]; onChange: (reviews: Review[]) => void; onNext: () => void; nextLabel: string; onProgress?: (text: string) => void; back?: { label: string; onClick: () => void } }) {
  const { reviews, onChange, onProgress } = props;
  const [queue] = useState(() => buildQueue(props.reviews));
  const [pos, setPos] = useState(0);
  const [reached, setReached] = useState(0);
  const [brush, setBrush] = useState<Role>('cho');
  const [open, setOpen] = useState<number | null>(null);
  const [undo, setUndo] = useState<{ index: number; before: Review } | null>(null);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(t);
  }, [undo]);

  const checking = pos < queue.length;
  useEffect(() => {
    onProgress?.(queue.length ? `${Math.min(pos + 1, queue.length)} / ${queue.length} 칸 확인` : '');
  }, [pos, queue.length]);

  const pieceCount = collectPieces(reviews).size;
  const put = (index: number, r: Review) => onChange(reviews.map((x, i) => (i === index ? r : x)));
  const throwAway = (index: number) => {
    setUndo({ index, before: reviews[index] });
    put(index, discard(reviews[index]));
  };
  const go = (p: number) => {
    setOpen(null);
    setPos(p);
    setReached((r) => Math.max(r, p));
  };

  const current = checking ? queue[pos] : null;
  const editing = open ?? current;

  return (
    <div class="check-layout">
      {queue.length > 0 && (
        <nav class="check-list" aria-label="확인할 칸">
          <span class="caption">앱이 나누다 헷갈린 칸</span>
          {queue.map((ri, qi) => {
            const st = listStatus(reviews[ri]);
            return (
              <button key={ri} type="button" class="check-item" aria-current={qi === pos && open === null ? 'step' : undefined} disabled={qi > reached} onClick={() => go(qi)}>
                <span class="check-item-ch">{reviews[ri].syllable}</span>
                <span class="caption">{st.text}</span>
                <i class={`dot-${st.tone}`} />
              </button>
            );
          })}
        </nav>
      )}

      <section class="check-main">
        {checking && open === null && <p class="caption">자동으로 나누지 못한 칸이에요. 역할을 고르고 그 역할의 획을 눌러 칠해 주세요.</p>}
        {!checking && open === null && (
          <div class="check-done">
            <h1 class="display">{queue.length ? '확인 끝!' : '확인할 칸이 없어요'}</h1>
            <p class="lead">글씨 조각 {pieceCount}개를 모았어요.</p>
          </div>
        )}
        {open !== null && (
          <div class="row">
            <h2>조각이 나온 칸 고치기</h2>
            <span class="spacer" />
            <button type="button" class="btn-link" onClick={() => setOpen(null)}>
              닫기
            </button>
          </div>
        )}
        {editing !== null && (
          <ReviewCard review={reviews[editing]} brush={brush} onBrush={setBrush} onChange={(r) => put(editing, restore(r))} onDiscard={() => throwAway(editing)} />
        )}
        {undo && undoable(reviews[undo.index]) && (
          <p class="banner" role="status">
            버렸어요.
            <span class="spacer" />
            <button
              type="button"
              onClick={() => {
                put(undo.index, undo.before);
                setUndo(null);
              }}
            >
              되돌리기
            </button>
          </p>
        )}
      </section>

      <aside class="check-side">
        <Pieces reviews={reviews} onOpen={setOpen} />
        <span class="spacer" />
        {checking ? (
          <div class="check-nav">
            <button type="button" class="btn-round" aria-label="이전 칸" onClick={() => go(pos - 1)} disabled={pos === 0}>
              <IconBack />
            </button>
            <button type="button" class="btn-primary btn-go" onClick={() => go(pos + 1)} disabled={!canAdvance(reviews[current!])}>
              {pos === queue.length - 1 ? '확인 끝내기' : '다음 칸'}
              <span aria-hidden="true">→</span>
            </button>
          </div>
        ) : (
          <div class="stack-sm">
            {!canProceed(reviews) && <p class="small muted">확인할 칸이 남았어요.</p>}
            <button type="button" class="btn-primary btn-go" onClick={props.onNext} disabled={!canProceed(reviews) || !pieceCount}>
              {props.nextLabel}
              <span aria-hidden="true">→</span>
            </button>
            {queue.length > 0 && (
              <button type="button" class="btn-link" onClick={() => go(queue.length - 1)}>
                확인한 칸 다시 보기
              </button>
            )}
          </div>
        )}
        {props.back && (
          <button type="button" class="btn-link" onClick={props.back.onClick}>
            {props.back.label}
          </button>
        )}
      </aside>
    </div>
  );
}
