import { IconContrast, IconMenu } from './parts';
import { THEME_CHOICES, type ThemeChoice } from './skin';

const THEME_NAME: Record<ThemeChoice, string> = { system: '기기 설정', light: '라이트', dark: '다크' };
const NO_FONT = '한 회차를 먼저 써 주세요';

export type HeaderPlace = 'intro' | 'home' | 'font' | 'install' | null;

// 상단 바는 화면이 바뀌어도 같은 자리에 다시 쓰이므로, 고른 뒤 메뉴를 직접 닫는다.
const closeMenu = (e: Event) => (e.currentTarget as Element).closest('details')?.removeAttribute('open');

function Nav(props: { label: string; current: HeaderPlace; canFont: boolean; onIntro: () => void; onHome: () => void; onFont: () => void; onInstall: () => void }) {
  return (
    <nav class="app-nav" aria-label={props.label}>
      <button type="button" aria-current={props.current === 'intro' ? 'page' : undefined} onClick={(e) => (closeMenu(e), props.onIntro())}>
        소개
      </button>
      <button type="button" aria-current={props.current === 'home' ? 'page' : undefined} onClick={(e) => (closeMenu(e), props.onHome())}>
        작업
      </button>
      <button type="button" aria-current={props.current === 'font' ? 'page' : undefined} disabled={!props.canFont} title={props.canFont ? undefined : NO_FONT} onClick={(e) => (closeMenu(e), props.onFont())}>
        폰트 받기
      </button>
      <button type="button" aria-current={props.current === 'install' ? 'page' : undefined} onClick={(e) => (closeMenu(e), props.onInstall())}>
        설치 방법
      </button>
    </nav>
  );
}

function ThemeList(props: { label: string; name: string; inMenu?: boolean; theme: ThemeChoice; onTheme: (t: ThemeChoice) => void }) {
  return (
    <fieldset class={props.inMenu ? 'menu-group' : 'menu-list'} aria-label={props.label}>
      {THEME_CHOICES.map((t) => (
        <label key={t} class="menu-item">
          <input type="radio" name={props.name} value={t} checked={props.theme === t} onChange={(e) => (closeMenu(e), props.onTheme(t))} />
          {THEME_NAME[t]}
        </label>
      ))}
    </fieldset>
  );
}

export function AppHeader(props: { current: HeaderPlace; canFont: boolean; theme: ThemeChoice; onHome: () => void; onFont: () => void; onInstall: () => void; onIntro: () => void; onTheme: (t: ThemeChoice) => void }) {
  const nav = { current: props.current, canFont: props.canFont, onIntro: props.onIntro, onHome: props.onHome, onFont: props.onFont, onInstall: props.onInstall };
  return (
    <header class="app-header">
      <button type="button" class="app-logo" aria-label="작업 목록으로" onClick={props.onHome}>
        <span class="logo-mark">글씨</span>
        <span class="logo-sub">GEULSSI</span>
      </button>
      <div class="app-wide">
        <Nav label="메뉴" {...nav} />
      </div>
      <details class="menu app-wide">
        <summary aria-label="화면 밝기 바꾸기">
          <IconContrast />
        </summary>
        <ThemeList label="화면 밝기" name="theme-wide" theme={props.theme} onTheme={props.onTheme} />
      </details>
      <details class="menu app-narrow">
        <summary aria-label="메뉴 열기">
          <IconMenu />
        </summary>
        <div class="menu-list">
          <Nav label="메뉴 (작은 화면)" {...nav} />
          {!props.canFont && <p class="caption menu-note">{NO_FONT}</p>}
          <ThemeList label="화면 밝기 (작은 화면)" name="theme-narrow" inMenu theme={props.theme} onTheme={props.onTheme} />
        </div>
      </details>
    </header>
  );
}
