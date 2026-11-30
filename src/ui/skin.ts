import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import type { Mode } from '../project/project';

export type ThemeChoice = 'system' | 'light' | 'dark';
export const THEME_CHOICES: readonly ThemeChoice[] = ['system', 'light', 'dark'];
export const THEME_KEY = 'geulssi-theme';

type Root = { dataset: Record<string, string | undefined> };

export function browserStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function readTheme(storage: Pick<Storage, 'getItem'> | undefined): ThemeChoice {
  try {
    const v = storage?.getItem(THEME_KEY);
    return THEME_CHOICES.find((c) => c === v) ?? 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(root: Root, choice: ThemeChoice) {
  if (choice === 'system') delete root.dataset.theme;
  else root.dataset.theme = choice;
}

export function chooseTheme(root: Root, storage: Pick<Storage, 'setItem'> | undefined, choice: ThemeChoice): boolean {
  applyTheme(root, choice);
  if (!storage) return false;
  try {
    storage.setItem(THEME_KEY, choice);
    return true;
  } catch {
    return false;
  }
}

export function skinFor(mode: Mode | undefined): 'crayon' | undefined {
  return mode === 'kid' ? 'crayon' : undefined;
}

const LIGHT = { paper: '#FFFFFF', ink: '#1B1F2A', cho: '#B8324A', jung: '#2E5DBE', jong: '#1F7032', guide: '#D9DCE8', base: '#8FA8E0' };
const TOKEN: Record<keyof typeof LIGHT, string> = { paper: '--paper', ink: '--ink', cho: '--jamo-cho', jung: '--jamo-jung', jong: '--jamo-jong', guide: '--guide', base: '--guide-base' };

export type CanvasColors = typeof LIGHT;

// 캔버스 픽셀에 직접 쓰는 값이라 #RRGGBB 만 받는다.
export function canvasColors(read: (name: string) => string): CanvasColors {
  const out = { ...LIGHT };
  for (const k of Object.keys(TOKEN) as (keyof CanvasColors)[]) {
    const v = read(TOKEN[k]).trim();
    if (/^#[0-9A-Fa-f]{6}$/.test(v)) out[k] = v.toUpperCase();
  }
  return out;
}

export const hexRgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

export const colorsOf = (el: Element) => canvasColors((n) => getComputedStyle(el).getPropertyValue(n));

interface SchemeMedia {
  addEventListener(type: 'change', f: () => void): void;
  removeEventListener(type: 'change', f: () => void): void;
}

export function watchColors(media: SchemeMedia | undefined, read: () => CanvasColors, on: (c: CanvasColors) => void): () => void {
  on(read());
  if (!media) return () => {};
  const change = () => on(read());
  media.addEventListener('change', change);
  return () => media.removeEventListener('change', change);
}

export function useCanvasColors(ref: RefObject<Element | null>): CanvasColors | null {
  const [colors, setColors] = useState<CanvasColors | null>(null);
  const sub = useRef<{ el: Element | null; stop: () => void }>({ el: null, stop: () => {} });
  // 그림 요소는 분기에 따라 나중에 생기거나 바뀔 수 있어 커밋마다 요소가 바뀌었는지 본다.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === sub.current.el) return;
    sub.current.stop();
    sub.current = { el, stop: el ? watchColors(globalThis.matchMedia?.('(prefers-color-scheme: dark)'), () => colorsOf(el), setColors) : () => {} };
  });
  useLayoutEffect(() => () => sub.current.stop(), []);
  return colors;
}
