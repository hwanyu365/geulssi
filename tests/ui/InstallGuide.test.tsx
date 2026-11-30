// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InstallGuide } from '../../src/ui/InstallGuide';

const host = document.createElement('div');
document.body.append(host);
afterEach(() => {
  act(() => render(null, host));
  vi.unstubAllGlobals();
});

const checkButton = () => [...host.querySelectorAll('button')].find((b) => b.textContent === '설치 여부 확인');
const click = async () => {
  await act(async () => {
    checkButton()!.click();
    await new Promise((r) => setTimeout(r, 0));
  });
};

describe('설치 여부 확인 버튼', () => {
  it('TC#111 글꼴 목록을 못 읽는 브라우저에서는 처음부터 버튼이 없다', () => {
    vi.stubGlobal('queryLocalFonts', undefined);
    act(() => render(<InstallGuide postScriptName="Geulssi-Regular" />, host));
    expect(checkButton()).toBeUndefined();
  });

  it('TC#111 확인 결과가 있으면 버튼과 결과를 두고, 권한이 거부되면 버튼을 숨긴다', async () => {
    vi.stubGlobal('queryLocalFonts', async () => [{ postscriptName: 'Geulssi-Regular' }]);
    act(() => render(<InstallGuide postScriptName="Geulssi-Regular" />, host));
    await click();
    expect(checkButton()).toBeDefined();
    expect(host.textContent).toContain('설치됨');

    act(() => render(null, host));
    vi.stubGlobal('queryLocalFonts', async () => {
      throw new Error('denied');
    });
    act(() => render(<InstallGuide postScriptName="Geulssi-Regular" />, host));
    await click();
    expect(checkButton()).toBeUndefined();
  });
});
