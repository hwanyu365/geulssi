import { useMemo, useState } from 'preact/hooks';
import { cellsFromRound, type Cell } from './draw/cells';
import { collectPieces, reviewCell, type Review } from './jamo/split';
import { DEFAULT_ROUND, planRound, type RoundSize } from './plan/select';
import { FontScreen } from './ui/FontScreen';
import { ReviewScreen } from './ui/ReviewScreen';
import { WriteScreen } from './ui/WriteScreen';

const SIZES: { label: string; size: RoundSize }[] = [
  { label: '적게', size: { sentences: 1, chars: 10 } },
  { label: '기본', size: DEFAULT_ROUND },
  { label: '많이', size: { sentences: 3, chars: 25 } },
  { label: '한 번에 전부', size: { sentences: DEFAULT_ROUND.sentences, chars: 'all' } },
];

type Screen = 'plan' | 'write' | 'review' | 'font';

export function App() {
  const [screen, setScreen] = useState<Screen>('plan');
  const [sizeIndex, setSizeIndex] = useState(1);
  const plan = useMemo(() => planRound(new Set(), SIZES[sizeIndex].size), [sizeIndex]);
  const [cells, setCells] = useState<Cell[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);

  if (screen === 'write') {
    return (
      <main>
        <h1>화면에 쓰기</h1>
        <WriteScreen
          cells={cells}
          onChange={setCells}
          onDone={() => {
            setReviews(cells.map(reviewCell).filter((r): r is Review => r !== null));
            setScreen('review');
          }}
        />
      </main>
    );
  }

  if (screen === 'review') {
    return (
      <main>
        <ReviewScreen reviews={reviews} onChange={setReviews} onNext={() => setScreen('font')} />
        <button type="button" onClick={() => setScreen('write')}>
          다시 쓰기
        </button>
      </main>
    );
  }

  if (screen === 'font') {
    return (
      <main>
        <FontScreen pieces={collectPieces(reviews)} />
        <button type="button" onClick={() => setScreen('review')}>
          확인하기로 돌아가기
        </button>
      </main>
    );
  }

  return (
    <main>
      <h1>글씨</h1>
      <p>오늘 쓸 내용</p>
      <fieldset>
        <legend>분량</legend>
        {SIZES.map((s, i) => (
          <label key={s.label}>
            <input type="radio" name="size" checked={i === sizeIndex} onChange={() => setSizeIndex(i)} />
            {s.label}
          </label>
        ))}
      </fieldset>
      <h2>문장</h2>
      <ol>
        {plan.sentences.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <h2>보충 글자 {plan.chars.length}자</h2>
      <p>{plan.chars.join(' ')}</p>
      <p>
        완성도 {plan.coverageBefore}% → 다 쓰면 {plan.coverageAfter}%
      </p>
      <button
        type="button"
        onClick={() => {
          setCells(cellsFromRound(plan));
          setScreen('write');
        }}
      >
        화면에 쓰기
      </button>
    </main>
  );
}
