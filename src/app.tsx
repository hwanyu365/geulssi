import { useMemo, useState } from 'preact/hooks';
import { DEFAULT_ROUND, planRound, type RoundSize } from './plan/select';

const SIZES: { label: string; size: RoundSize }[] = [
  { label: '적게', size: { sentences: 1, chars: 10 } },
  { label: '기본', size: DEFAULT_ROUND },
  { label: '많이', size: { sentences: 3, chars: 25 } },
  { label: '한 번에 전부', size: { sentences: DEFAULT_ROUND.sentences, chars: 'all' } },
];

export function App() {
  const [sizeIndex, setSizeIndex] = useState(1);
  const plan = useMemo(() => planRound(new Set(), SIZES[sizeIndex].size), [sizeIndex]);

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
    </main>
  );
}
