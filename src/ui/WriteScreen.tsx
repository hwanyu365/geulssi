import { useEffect, useRef, useState } from 'preact/hooks';
import { addStroke, clearCell, undoStroke, type Cell, type Point, type Stroke } from '../draw/cells';
import { CELL_SIZE, STROKE_WIDTH } from '../draw/raster';
import { StrokeTracker } from '../draw/tracker';
import { BASELINE, X_HEIGHT, isAscii } from '../latin/ascii';

const VIEW = 320;

function guideLine(ctx: CanvasRenderingContext2D, y: number, color: string) {
  ctx.strokeStyle = color;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(CELL_SIZE, y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCell(canvas: HTMLCanvasElement, strokes: readonly Stroke[], ascii: boolean) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, CELL_SIZE, CELL_SIZE);
  ctx.strokeStyle = '#ddd';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, CELL_SIZE - 1, CELL_SIZE - 1);
  if (ascii) {
    guideLine(ctx, X_HEIGHT, '#ccc');
    guideLine(ctx, BASELINE, '#6b9bd8');
  } else {
    ctx.beginPath();
    ctx.moveTo(CELL_SIZE / 2, 0);
    ctx.lineTo(CELL_SIZE / 2, CELL_SIZE);
    ctx.moveTo(0, CELL_SIZE / 2);
    ctx.lineTo(CELL_SIZE, CELL_SIZE / 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#111';
  ctx.lineWidth = STROKE_WIDTH;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    ctx.beginPath();
    s.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (s.length === 1) ctx.lineTo(s[0][0] + 0.1, s[0][1]);
    ctx.stroke();
  }
}

export function WriteScreen(props: { cells: Cell[]; onChange: (cells: Cell[]) => void; onDone: () => void }) {
  const { cells, onChange, onDone } = props;
  const [index, setIndex] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tracker = useRef(new StrokeTracker());
  const cell = cells[index];

  const update = (next: Cell) => onChange(cells.map((c, i) => (i === index ? next : c)));

  useEffect(() => {
    if (canvas.current) drawCell(canvas.current, cell.strokes, isAscii(cell.syllable));
  }, [cell]);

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
    drawCell(canvas.current!, [...cell.strokes, tracker.current.current!], isAscii(cell.syllable));
  };
  const onMove = (e: PointerEvent) => {
    e.preventDefault();
    if (!tracker.current.move(e.pointerId, toCell(e))) return;
    drawCell(canvas.current!, [...cell.strokes, tracker.current.current!], isAscii(cell.syllable));
  };
  const onUp = (e: PointerEvent) => {
    const stroke = tracker.current.up(e.pointerId);
    if (stroke) update(addStroke(cell, stroke));
  };

  const last = index === cells.length - 1;
  return (
    <section class="write">
      <p class="progress">
        {index + 1} / {cells.length}
      </p>
      <p class="target">{cell.syllable}</p>
      <canvas
        class="paper-surface"
        ref={canvas}
        width={CELL_SIZE}
        height={CELL_SIZE}
        style={{ width: `${VIEW}px`, height: `${VIEW}px`, touchAction: 'none', border: '1px solid #999' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      <div class="actions">
        <button type="button" onClick={() => update(undoStroke(cell))} disabled={!cell.strokes.length}>
          지우기
        </button>
        <button type="button" onClick={() => update(clearCell(cell))} disabled={!cell.strokes.length}>
          칸 비우기
        </button>
        <button type="button" onClick={() => setIndex(index - 1)} disabled={index === 0}>
          이전
        </button>
        <button type="button" onClick={() => (last ? onDone() : setIndex(index + 1))}>
          {last ? '확인하기' : '다음'}
        </button>
      </div>
    </section>
  );
}
