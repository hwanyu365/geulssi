// @vitest-environment happy-dom
import { render } from 'preact';
import { useRef } from 'preact/hooks';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { useCanvasColors } from '../../src/ui/skin';

function Probe(props: { canvas: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colors = useCanvasColors(ref);
  return props.canvas ? <canvas ref={ref} data-colors={colors ? colors.paper : 'none'} /> : <svg />;
}

const host = document.createElement('div');
document.body.append(host);
afterEach(() => act(() => render(null, host)));

describe('그림 색 읽는 때 (화면)', () => {
  it('TC#104 그림 요소가 처음에 없다가 나중에 생겨도 그때 색을 읽는다', () => {
    act(() => render(<Probe canvas={false} />, host));
    act(() => render(<Probe canvas={true} />, host));
    expect(host.querySelector('canvas')!.dataset.colors).toBe('#FFFFFF');
  });

  it('TC#104 처음부터 있던 그림 요소는 들어올 때 색을 읽는다', () => {
    act(() => render(<Probe canvas={true} />, host));
    expect(host.querySelector('canvas')!.dataset.colors).toBe('#FFFFFF');
  });
});
