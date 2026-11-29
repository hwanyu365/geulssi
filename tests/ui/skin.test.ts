import { describe, expect, it } from 'vitest';
import { applyTheme, canvasColors, chooseTheme, readTheme, skinFor, THEME_KEY } from '../../src/ui/skin';

const root = () => ({ dataset: {} as Record<string, string | undefined> });

describe('테마 고르기', () => {
  it('TC#97 저장 값은 세 값만 받고 그 밖·읽기 실패는 기기 설정이며, 고르면 바로 바뀌고 저장 실패도 화면은 바뀐다', () => {
    const store = (v: string | null) => ({ getItem: (k: string) => (k === THEME_KEY ? v : null) });
    expect(readTheme(store('light'))).toBe('light');
    expect(readTheme(store('dark'))).toBe('dark');
    expect(readTheme(store('system'))).toBe('system');
    expect(readTheme(store('sepia'))).toBe('system');
    expect(readTheme(store(null))).toBe('system');
    expect(readTheme(undefined)).toBe('system');
    expect(
      readTheme({
        getItem: () => {
          throw new Error('blocked');
        },
      }),
    ).toBe('system');

    const r = root();
    applyTheme(r, 'dark');
    expect(r.dataset.theme).toBe('dark');
    applyTheme(r, 'system');
    expect('theme' in r.dataset).toBe(false);

    const saved: Record<string, string> = {};
    expect(chooseTheme(r, { setItem: (k, v) => void (saved[k] = v) }, 'light')).toBe(true);
    expect(r.dataset.theme).toBe('light');
    expect(saved[THEME_KEY]).toBe('light');
    const full = {
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(chooseTheme(r, full, 'dark')).toBe(false);
    expect(r.dataset.theme).toBe('dark');
    expect(chooseTheme(r, undefined, 'system')).toBe(false);
    expect('theme' in r.dataset).toBe(false);
  });
});

describe('아이 작업 크레용', () => {
  it('TC#98 아이 작업이면 크레용, 아니면 없음', () => {
    expect(skinFor('kid')).toBe('crayon');
    expect(skinFor('normal')).toBeUndefined();
    expect(skinFor(undefined)).toBeUndefined();
  });
});

describe('그림 색', () => {
  it('TC#99 그림 색은 그 자리의 토큰에서 읽고, 값이 비면 라이트 값이다', () => {
    const dark: Record<string, string> = { '--paper': ' #121626', '--ink': '#F2F4FA', '--jamo-cho': '#F07C8A', '--jamo-jung': '#7FA6F2', '--jamo-jong': '#6CC77E', '--guide': '#2E3550', '--guide-base': '#5C74C4' };
    expect(canvasColors((n) => dark[n] ?? '')).toEqual({ paper: '#121626', ink: '#F2F4FA', cho: '#F07C8A', jung: '#7FA6F2', jong: '#6CC77E', guide: '#2E3550', base: '#5C74C4' });
    expect(canvasColors(() => '')).toEqual({ paper: '#FFFFFF', ink: '#1B1F2A', cho: '#B8324A', jung: '#2E5DBE', jong: '#1F7032', guide: '#D9DCE8', base: '#8FA8E0' });
    expect(canvasColors(() => 'red').paper).toBe('#FFFFFF');
  });
});
