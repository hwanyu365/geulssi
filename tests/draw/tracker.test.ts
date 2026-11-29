import { describe, expect, it } from 'vitest';
import { StrokeTracker } from '../../src/draw/tracker';

describe('획 추적', () => {
  it('TC#53 다른 포인터의 시작·이동·끝은 진행 중인 획에 섞이지 않는다', () => {
    const t = new StrokeTracker();
    expect(t.down(1, [10, 10])).toBe(true);
    expect(t.down(2, [200, 200])).toBe(false);
    t.move(2, [210, 210]);
    t.move(1, [20, 20]);
    expect(t.up(2)).toBeNull();
    expect(t.current).toEqual([[10, 10], [20, 20]]);
    expect(t.up(1)).toEqual([[10, 10], [20, 20]]);
    expect(t.current).toBeNull();

    expect(t.down(2, [5, 5])).toBe(true);
    expect(t.up(2)).toEqual([[5, 5]]);
  });
});
