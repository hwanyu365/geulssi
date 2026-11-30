import type { ComponentChildren } from 'preact';
import { STEP_NAMES } from './view';

const icon = (d: ComponentChildren, size = 22) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {d}
  </svg>
);

export const IconBack = () => icon(<path d="M15 5l-7 7 7 7" />);
export const IconClose = () => icon(<path d="M6 6l12 12M18 6L6 18" />);
export const IconMore = () => icon(<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3" />);
export const IconPen = () => icon(<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" />, 20);
export const IconClock = () => icon(<><circle cx="12" cy="12" r="8" /><path d="M12 7v5l3 2" /></>, 20);
export const IconMenu = () => icon(<path d="M4 8h16M4 16h16" />);
export const IconContrast = () => icon(<><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" /></>, 20);
export const IconLock = () => icon(<><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>, 20);

export function TopBar(props: { title?: ComponentChildren; back?: { label: string; onClick: () => void; close?: boolean }; children?: ComponentChildren }) {
  return (
    <header class="topbar">
      {props.back && (
        <button type="button" class="btn-icon" aria-label={props.back.label} onClick={props.back.onClick}>
          {props.back.close ? <IconClose /> : <IconBack />}
        </button>
      )}
      {props.title && <span class="topbar-title">{props.title}</span>}
      <span class="spacer" />
      {props.children}
    </header>
  );
}

export function Steps(props: { now: number }) {
  return (
    <ol class="steps" aria-label={`${props.now}단계: ${STEP_NAMES[props.now - 1]}`}>
      {STEP_NAMES.map((name, i) => (
        <li key={name} class={i + 1 < props.now ? 'done' : i + 1 === props.now ? 'now' : ''} aria-current={i + 1 === props.now ? 'step' : undefined}>
          {String(i + 1).padStart(2, '0')} {name}
        </li>
      ))}
    </ol>
  );
}

const C = 2 * Math.PI * 27;

export function Ring(props: { now: number; next?: number; label: string }) {
  const dash = (v: number) => `${(Math.max(0, Math.min(100, v)) / 100) * C} ${C}`;
  return (
    <svg class="ring" width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={props.label}>
      <circle class="ring-track" cx="32" cy="32" r="27" fill="none" stroke-width="6" />
      {props.next !== undefined && <circle class="ring-next" cx="32" cy="32" r="27" fill="none" stroke-width="6" stroke-dasharray={dash(props.next)} transform="rotate(-90 32 32)" />}
      <circle class="ring-now" cx="32" cy="32" r="27" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray={dash(props.now)} transform="rotate(-90 32 32)" />
      <text class="ring-text" x="32" y="37" text-anchor="middle" font-size="15">
        {Math.round(props.now)}%
      </text>
    </svg>
  );
}

export function Bar(props: { now: number; next?: number; goal?: number; label: string }) {
  return (
    <div class="bar" role="img" aria-label={props.label}>
      {props.next !== undefined && <span class="bar-next" style={{ width: `${props.next}%` }} />}
      <span style={{ width: `${props.now}%` }} />
      {props.goal !== undefined && <i class="bar-goal" style={{ left: `${props.goal}%` }} />}
    </div>
  );
}

export function ClosedBanner(props: { onReload: () => void }) {
  return (
    <p class="banner" role="alert">
      새 버전이 다른 탭에서 열렸어요. 이 탭에서는 더 저장되지 않아요.
      <span class="spacer" />
      <button type="button" onClick={props.onReload}>
        새로 고침
      </button>
    </p>
  );
}
