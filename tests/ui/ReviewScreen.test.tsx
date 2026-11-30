// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reviewCell, type Review } from '../../src/jamo/split';
import { ReviewScreen } from '../../src/ui/ReviewScreen';

const host = document.createElement('div');
document.body.append(host);

beforeEach(() => {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : k === 'createImageData' ? () => ({ data: new Uint8ClampedArray(256 * 256 * 4) }) : () => undefined),
    set: (t, k, v) => ((t[k as string] = v), true),
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
});
afterEach(() => {
  act(() => render(null, host));
  vi.restoreAllMocks();
});

describe('확인 화면 조각 묶음', () => {
  it('TC#109 영문 조각은 "영문·숫자" 묶음으로 보이고 화면이 멈추지 않는다', () => {
    const review = reviewCell({
      syllable: 'A',
      strokes: [
        [
          [60, 200],
          [128, 40],
          [196, 200],
        ],
      ],
    }) as Review;
    act(() => render(<ReviewScreen reviews={[review]} onChange={() => {}} onNext={() => {}} nextLabel="저장" />, host));
    expect([...host.querySelectorAll('.piece-name')].map((e) => e.textContent)).toEqual(['영문·숫자']);
    expect(host.querySelector('.piece')?.getAttribute('aria-label')).toBe('A에서 떼어 낸 조각 열기');
  });
});

describe('확인하기 화면 구성', () => {
  it('TC#124 칸 목록·지금 칸·열지 않은 칸·칸 수 문구·조각·확인 끝', () => {
    const two = [
      [
        [40, 50],
        [110, 50],
        [100, 120],
      ],
      [
        [170, 30],
        [170, 220],
      ],
    ] as [number, number][][];
    let reviews = ['젖', '맑', '가'].map((syllable) => reviewCell({ syllable, strokes: two }) as Review);
    expect(reviews.filter((r) => r.needsCheck).length).toBe(2);
    const onProgress = vi.fn();
    const onBack = vi.fn();
    const show = () =>
      act(() =>
        render(
          <ReviewScreen
            reviews={reviews}
            onChange={(r) => {
              reviews = r;
              show();
            }}
            onNext={() => {}}
            nextLabel="오늘 쓴 글씨 저장하기"
            onProgress={onProgress}
            back={{ label: '다시 쓰기', onClick: onBack }}
          />,
          host,
        ),
      );
    show();
    const items = () => [...host.querySelectorAll('.check-list button')] as HTMLButtonElement[];
    expect(items().length).toBe(2);
    expect(items()[0].getAttribute('aria-current')).toBe('step');
    expect(items()[1].disabled).toBe(true);
    expect(onProgress).toHaveBeenLastCalledWith('1 / 2 칸 확인');
    expect(host.querySelectorAll('.piece').length).toBeGreaterThan(0);
    const back = [...host.querySelectorAll('.check-side button')].find((b) => b.textContent === '다시 쓰기') as HTMLButtonElement;
    act(() => back.click());
    expect(onBack).toHaveBeenCalledTimes(1);

    const click = (text: string) => act(() => ([...host.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(text)) as HTMLButtonElement).click());
    click('이 칸 버리기');
    click('다음 칸');
    expect(onProgress).toHaveBeenLastCalledWith('2 / 2 칸 확인');
    expect(items()[0].disabled).toBe(false);
    click('이 칸 버리기');
    click('확인 끝내기');
    expect(host.textContent).toContain('확인 끝!');
    expect([...host.querySelectorAll('button')].some((b) => b.textContent?.trim().startsWith('오늘 쓴 글씨 저장하기'))).toBe(true);
  });
});
