export interface BuildState {
  busy: boolean;
  family: string;
  otfUrl?: string;
  otfMs?: number;
  woff2Url?: string;
  woff2Ms?: number;
  error?: string;
  previewFailed?: boolean;
}

export type BuildEvent =
  | { type: 'start'; family: string }
  | { type: 'otf'; url: string; ms: number }
  | { type: 'woff2'; url: string; ms: number }
  | { type: 'error'; message: string }
  | { type: 'previewError' };

export const IDLE: BuildState = { busy: false, family: '' };

const settle = (s: BuildState): BuildState => ({ ...s, busy: !(s.otfUrl && s.woff2Url) });

export function progress(state: BuildState, event: BuildEvent): BuildState {
  switch (event.type) {
    case 'start':
      return { ...IDLE, busy: true, family: event.family };
    case 'otf':
      return settle({ ...state, otfUrl: event.url, otfMs: event.ms });
    case 'woff2':
      return settle({ ...state, woff2Url: event.url, woff2Ms: event.ms });
    case 'error':
      return { ...state, busy: false, error: event.message };
    case 'previewError':
      return { ...state, previewFailed: true };
  }
}
