import { useEffect, useRef, useState } from 'preact/hooks';
import { addStroke, clearCell, undoStroke, type Cell, type Point, type Stroke } from '../draw/cells';
import { CELL_SIZE, rasterize, STROKE_WIDTH } from '../draw/raster';
import { StrokeTracker } from '../draw/tracker';
import { BASELINE, X_HEIGHT, isAscii } from '../latin/ascii';
import { IconBack } from './parts';
import { hexRgb, useCanvasColors, type CanvasColors } from './skin';
import { nextButton } from './view';

function guideLine(ctx: CanvasRenderingContext2D, y: number, color: string) {
  ctx.strokeStyle = color;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(CELL_SIZE, y);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawCell(canvas: HTMLCanvasElement, cell: Cell, color: CanvasColors, extra?: Stroke) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, CELL_SIZE, CELL_SIZE);
  ctx.strokeStyle = color.guide;
  ctx.lineWidth = 1;
  if (isAscii(cell.syllable)) {
    guideLine(ctx, X_HEIGHT, color.guide);
    guideLine(ctx, BASELINE, color.base);
  } else {
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(CELL_SIZE / 2, 8);
    ctx.lineTo(CELL_SIZE / 2, CELL_SIZE - 8);
    ctx.moveTo(8, CELL_SIZE / 2);
    ctx.lineTo(CELL_SIZE - 8, CELL_SIZE / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (cell.bitmap) {
    const img = ctx.getImageData(0, 0, CELL_SIZE, CELL_SIZE);
    const ink = [...hexRgb(color.ink), 255];
    cell.bitmap.forEach((v, i) => v && img.data.set(ink, i * 4));
    ctx.putImageData(img, 0, 0);
  }
  ctx.strokeStyle = color.ink;
  ctx.lineWidth = STROKE_WIDTH;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of extra ? [...cell.strokes, extra] : cell.strokes) {
    ctx.beginPath();
    s.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (s.length === 1) ctx.lineTo(s[0][0] + 0.1, s[0][1]);
    ctx.stroke();
  }
}

function CellThumb(props: { cell: Cell }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colors = useCanvasColors(ref);
  useEffect(() => {
    if (!ref.current || !colors) return;
    const ctx = ref.current.getContext('2d');
    if (!ctx) return;
    const ink = rasterize(props.cell.strokes);
    const img = ctx.createImageData(CELL_SIZE, CELL_SIZE);
    const rgb = [...hexRgb(colors.ink), 255];
    ink.forEach((v, i) => (v || props.cell.bitmap?.[i]) && img.data.set(rgb, i * 4));
    ctx.putImageData(img, 0, 0);
  }, [props.cell, colors]);
  return <canvas ref={ref} width={CELL_SIZE} height={CELL_SIZE} aria-hidden="true" />;
}

type CellState = 'done' | 'now' | 'todo';

function Sheet(props: { title: string; cells: readonly Cell[]; from: number; index: number; kind: 'sentence' | 'extra'; onIndex: (i: number) => void }) {
  const state = (c: Cell, i: number): CellState => (i === props.index ? 'now' : c.strokes.length || c.bitmap ? 'done' : 'todo');
  const here = props.index >= props.from && props.index < props.from + props.cells.length;
  return (
    <section class={`sheet${here ? ' has-now' : ''}`}>
      <h2 class="field-label">{props.title}</h2>
      <div class={`ms ms-${props.kind}`}>
        {props.cells.map((c, k) => {
          const i = props.from + k;
          const st = state(c, i);
          return (
            <button key={i} type="button" class={`ms-cell ${st}`} aria-current={st === 'now' ? 'step' : undefined} aria-label={`${i + 1}번째 칸 ${c.syllable}${st === 'done' ? ' · 씀' : ''}`} onClick={() => props.onIndex(i)}>
              {st === 'done' ? <CellThumb cell={c} /> : c.syllable}
            </button>
          );
        })}
      </div>
    </section>
  );
}

const sentenceCells = (round: { sentences: readonly string[] }) => [...round.sentences.join('')].filter((ch) => ch >= '가' && ch <= '힣').length;

export function WriteScreen(props: {
  cells: Cell[];
  round: { sentences: readonly string[]; chars: readonly string[] };
  index: number;
  onIndex: (i: number) => void;
  onChange: (cells: Cell[]) => void;
  onDone: () => void;
}) {
  const { cells, onChange, onDone, index } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const colors = useCanvasColors(canvas);
  const tracker = useRef(new StrokeTracker());
  const [notice, setNotice] = useState('');
  const cell = cells[index];
  const empty = !cell.strokes.length && !cell.bitmap;
  const next = nextButton(index, cells.length, empty);

  const update = (c: Cell) => onChange(cells.map((x, i) => (i === index ? c : x)));

  useEffect(() => {
    if (canvas.current && colors) drawCell(canvas.current, cell, colors);
  }, [cell, colors]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 2500);
    return () => clearTimeout(t);
  }, [notice]);

  const toCell = (e: PointerEvent): Point => {
    const r = canvas.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * CELL_SIZE;
    const y = ((e.clientY - r.top) / r.height) * CELL_SIZE;
    return [Math.round(Math.min(CELL_SIZE, Math.max(0, x))), Math.round(Math.min(CELL_SIZE, Math.max(0, y)))];
  };

  const onDown = (e: PointerEvent) => {
    e.preventDefault();
    if (e.button !== 0 || !tracker.current.down(e.pointerId, toCell(e))) return;
    canvas.current!.setPointerCapture(e.pointerId);
    if (colors) drawCell(canvas.current!, cell, colors, tracker.current.current!);
  };
  const onMove = (e: PointerEvent) => {
    e.preventDefault();
    if (!tracker.current.move(e.pointerId, toCell(e))) return;
    if (colors) drawCell(canvas.current!, cell, colors, tracker.current.current!);
  };
  const onUp = (e: PointerEvent) => {
    const stroke = tracker.current.up(e.pointerId);
    if (stroke) update(addStroke(cell, stroke));
  };

  const goNext = () => {
    if (next.skip) setNotice('이 칸은 건너뛸게요. 다음 회차에 다시 나와요.');
    if (index === cells.length - 1) onDone();
    else props.onIndex(index + 1);
  };

  const split = sentenceCells(props.round);
  const label = next.label === '다음 글자' ? `다음 글자 · ${cells[index + 1].syllable}` : next.label;

  return (
    <>
      <div class="write-layout">
        <aside class="write-sheet">
          {split > 0 && <Sheet title="오늘 쓸 문장" cells={cells.slice(0, split)} from={0} index={index} kind="sentence" onIndex={props.onIndex} />}
          {cells.length > split && <Sheet title={`${cells.slice(split).some((c) => isAscii(c.syllable)) ? '영문·숫자' : '보충 글자'} ${cells.length - split}`} cells={cells.slice(split)} from={split} index={index} kind="extra" onIndex={props.onIndex} />}
        </aside>
        <section class="write-stage">
          <p class="write-now">
            <span class="caption">지금 쓸 글자</span>
            <span class="write-target" lang="ko">
              {cell.syllable}
            </span>
          </p>
          <canvas
            class="write-cell paper-surface"
            ref={canvas}
            width={CELL_SIZE}
            height={CELL_SIZE}
            aria-label={`"${cell.syllable}" 쓰는 칸`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />
          <p class="caption">펜·손가락·마우스로 칸을 꽉 채워 크게 쓰세요</p>
          <p class="toast" role="status" aria-live="polite">
            {notice}
          </p>
        </section>
        <aside class="write-side">
          <h2 class="field-label">고치기</h2>
          <button type="button" onClick={() => update(undoStroke(cell))} disabled={!cell.strokes.length}>
            한 획 지우기
          </button>
          <button type="button" onClick={() => update(clearCell(cell))} disabled={empty}>
            이 칸 다시 쓰기
          </button>
          <button type="button" onClick={() => props.onIndex(index - 1)} disabled={index === 0}>
            <IconBack />
            {index > 0 ? `이전 글자 · ${cells[index - 1].syllable}` : '이전 글자'}
          </button>
          <span class="spacer" />
          <button type="button" class="btn-primary btn-go write-go" onClick={goNext}>
            {label}
            <span aria-hidden="true">→</span>
          </button>
        </aside>
      </div>
      <div class="strip" aria-hidden="true">
        {cells.map((c, i) => (
          <span key={i} class={i === index ? 'now' : c.strokes.length || c.bitmap ? 'done' : 'todo'} />
        ))}
      </div>
    </>
  );
}
