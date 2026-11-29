import { describe, expect, it } from 'vitest';
import { APP_TITLE, App } from '../src/app';

describe('스모크', () => {
  it('앱 컴포넌트를 불러온다', () => {
    expect(typeof App).toBe('function');
    expect(APP_TITLE).toBe('글씨');
  });
});
