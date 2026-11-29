import { useEffect, useRef } from 'preact/hooks';
import { CELL_SIZE, STROKE_WIDTH } from '../draw/raster';
import { canProceed, collectPieces, discard, reviewOrder, setRole, type Piece, type Review, type Role } from '../jamo/split';

const ROLE_COLOR: Record<Role, string> = { cho: '#d1495b', jung: '#2e6fd8', jong: '#2f9e44' };
const ROLE_NAME: Record<Role, string> = { cho: '초성', jung: '중성', jong: '종성' };
const NEXT_ROLE: Record<Role, Role> = { cho: 'jung', jung: 'jong', jong: 'cho' };
const JAMO = {
  c: 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',
  j: 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',
  k: ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ',
};

function jamoOf(key: string): string {
  const role = key[0] as keyof typeof JAMO;
  return JAMO[role][Number(key.slice(1).split('.')[0])];
}

function BitmapView(props: { piece: Piece }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    const img = ctx.createImageData(CELL_SIZE, CELL_SIZE);
    props.piece.bitmap.forEach((v, i) => {
      const c = v ? 0 : 255;
      img.data.set([c, c, c, 255], i * 4);
    });
    ctx.putImageData(img, 0, 0);
  }, [props.piece]);
  return <canvas ref={ref} width={CELL_SIZE} height={CELL_SIZE} title={`${props.piece.from} → ${props.piece.key}`} style={{ width: '48px', height: '48px', border: '1px solid #ccc' }} />;
}

function StrokeEditor(props: { review: Review; onChange: (r: Review) => void }) {
  const { review, onChange } = props;
  return (
    <div class="check">
      <p>
        <strong>{review.syllable}</strong> {review.needsCheck ? '확인 필요: 획을 눌러 초성·중성·종성을 바꾸세요' : '고쳤어요'}
      </p>
      <svg viewBox={`0 0 ${CELL_SIZE} ${CELL_SIZE}`} width={160} height={160} style={{ border: '1px solid #999' }}>
        {review.strokes.map((s, i) => (
          <polyline
            key={i}
            points={s.map((p) => p.join(',')).join(' ')}
            fill="none"
            stroke={ROLE_COLOR[review.roles[i]]}
            stroke-width={STROKE_WIDTH * 1.6}
            stroke-linecap="round"
            stroke-linejoin="round"
            style={{ cursor: 'pointer' }}
            onClick={() => onChange(setRole(review, i, NEXT_ROLE[review.roles[i]]))}
          />
        ))}
      </svg>
      <p>
        {(Object.keys(ROLE_COLOR) as Role[]).map((r) => (
          <span key={r} style={{ color: ROLE_COLOR[r], marginRight: '8px' }}>
            ■ {ROLE_NAME[r]}
          </span>
        ))}
        <button type="button" onClick={() => onChange(discard(review))}>
          버리기
        </button>
      </p>
    </div>
  );
}

export function ReviewScreen(props: { reviews: Review[]; onChange: (reviews: Review[]) => void; onNext: () => void; nextLabel: string }) {
  const { reviews, onChange, onNext, nextLabel } = props;
  const pending = reviewOrder(reviews).filter((r) => r.needsCheck && !r.discarded);
  const pieces = [...collectPieces(reviews).values()];
  const groups = new Map<string, Piece[]>();
  for (const p of pieces) {
    const name = jamoOf(p.key);
    groups.set(name, [...(groups.get(name) ?? []), p]);
  }
  const replace = (from: Review, to: Review) => onChange(reviews.map((r) => (r === from ? to : r)));

  return (
    <section class="review">
      <h2>확인하기</h2>
      <p>
        확인 필요 {pending.length}칸 · 글씨 조각 {pieces.length}개
      </p>
      {pending.map((r) => (
        <StrokeEditor key={reviews.indexOf(r)} review={r} onChange={(next) => replace(r, next)} />
      ))}
      {[...groups.entries()].map(([name, list]) => (
        <div key={name} class="group">
          <span>{name}</span> {list.map((p) => <BitmapView key={p.key} piece={p} />)}
        </div>
      ))}
      {!canProceed(reviews) && <p>확인 필요 칸을 고치거나 버려야 다음으로 넘어갈 수 있어요.</p>}
      <button type="button" onClick={onNext} disabled={!canProceed(reviews) || !pieces.length}>
        {nextLabel}
      </button>
    </section>
  );
}
