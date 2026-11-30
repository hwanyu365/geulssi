import { useEffect, useRef, useState } from 'preact/hooks';
import { addStroke, clearCell, undoStroke, type Cell, type Point, type Stroke } from '../draw/cells';
import { CELL_SIZE, STROKE_WIDTH } from '../draw/raster';
import { StrokeTracker } from '../draw/tracker';
import { BASELINE, X_HEIGHT, isAscii } from '../latin/ascii';
import { IconBack } from './parts';
import { hexRgb, useCanvasColors, type CanvasColors } from './skin';
import { nextButton, writeContext } from './view';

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

function Context(props: { round: { sentences: readonly string[]; chars: readonly string[] }; index: number }) {
  const ctx = writeContext(props.round, props.index);
  if (ctx.kind === 'chars') return <p class="write-context muted">{ctx.label}</p>;
  const chars = [...ctx.text];
  return (
    <p class="write-context muted" aria-label={`문장: ${ctx.text}`}>
      {chars.slice(0, ctx.at).join('')}
      <mark>{chars[ctx.at]}</mark>
      {chars.slice(ctx.at + 1).join('')}
    </p>
  );
}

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

  return (
    <>
      <section class="write">
        <Context round={props.round} index={index} />
        <p class="write-target" lang="ko">
          {cell.syllable}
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
        <div class="write-tools">
          <button type="button" onClick={() => update(undoStroke(cell))} disabled={!cell.strokes.length}>
            한 획 지우기
          </button>
          <button type="button" onClick={() => update(clearCell(cell))} disabled={empty}>
            다시 쓰기
          </button>
          <button type="button" class="btn-square" aria-label="이전 글자" onClick={() => props.onIndex(index - 1)} disabled={index === 0}>
            <IconBack />
          </button>
        </div>
        <p class="toast" role="status" aria-live="polite">
          {notice}
        </p>
      </section>
      <div class="actions">
        <button type="button" class="btn-primary" onClick={goNext}>
          {next.label}
        </button>
      </div>
    </>
  );
}
