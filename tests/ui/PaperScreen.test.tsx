// @vitest-environment happy-dom
import { options, render, type VNode } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaperScreen } from '../../src/ui/PaperScreen';

const host = document.createElement('div');
document.body.append(host);
const backgrounds: string[] = [];
const original = options.vnode;

beforeEach(() => {
  backgrounds.length = 0;
  // happy-dom 은 그라데이션 배경 값을 버리므로 preact 가 넘기는 스타일 값을 읽는다.
  options.vnode = (v: VNode) => {
    const style = (v.props as { style?: { background?: unknown } }).style;
    if (typeof style?.background === 'string' && style.background.includes('gradient')) backgrounds.push(style.background);
    original?.(v);
  };
  vi.stubGlobal(
    'Worker',
    class {
      postMessage() {}
      terminate() {}
    },
  );
});
afterEach(() => {
  act(() => render(null, host));
  options.vnode = original;
  vi.unstubAllGlobals();
});

describe('인쇄 칸 안내선', () => {
  it('TC#110 인쇄 칸은 영문이면 소문자 높이·기준선, 한글이면 십자선을 깐다', () => {
    act(() => render(<PaperScreen round={{ sentences: [], chars: ['g', '가', 'Q'] }} onDone={() => {}} />, host));
    const latin = backgrounds.filter((b) => /c8dcf5/i.test(b));
    const cross = backgrounds.filter((b) => !/c8dcf5/i.test(b));
    expect(latin).toHaveLength(2);
    expect(cross).toHaveLength(1);
    expect(cross[0]).toMatch(/center/);
  });
});
