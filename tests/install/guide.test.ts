import { describe, expect, it } from 'vitest';
import { GUIDES, afterCheck, checkInstalled, detectOs, initialCheck } from '../../src/install/guide';

const UA = {
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  linux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
};

describe('설치 안내', () => {
  it('TC#49 운영체제를 판별하고 운영체제마다 다른 설치·제거 안내가 나온다', () => {
    expect(detectOs(UA.windows, 0)).toBe('windows');
    expect(detectOs(UA.mac, 0)).toBe('mac');
    expect(detectOs(UA.mac, 5)).toBe('ios');
    expect(detectOs(UA.android, 5)).toBe('android');
    expect(detectOs(UA.iphone, 5)).toBe('ios');
    expect(detectOs(UA.linux, 0)).toBe('windows');

    const oses = ['windows', 'mac', 'android', 'ios'] as const;
    expect(Object.keys(GUIDES).sort()).toEqual([...oses].sort());
    for (const os of oses) {
      expect(GUIDES[os].install.length).toBeGreaterThan(0);
      expect(GUIDES[os].remove.length).toBeGreaterThan(0);
    }
    expect(new Set(oses.map((os) => GUIDES[os].install.join())).size).toBe(4);
  });

  it('TC#50 같은 PostScript 이름이 있으면 설치됨, 없으면 아직 안 됨, 지원·허락이 없으면 확인 불가', async () => {
    const fonts = [{ postscriptName: 'Arial-Regular' }, { postscriptName: 'Geulssi-ab12-R3' }];
    expect(await checkInstalled(async () => fonts, 'Geulssi-ab12-R3')).toBe('installed');
    expect(await checkInstalled(async () => fonts, 'Geulssi-ab12-R4')).toBe('missing');
    expect(await checkInstalled(undefined, 'Geulssi-ab12-R3')).toBe('unavailable');
    const denied = async () => {
      throw new DOMException('denied', 'NotAllowedError');
    };
    expect(await checkInstalled(denied, 'Geulssi-ab12-R3')).toBe('unavailable');

    expect(initialCheck(undefined)).toEqual({ canCheck: false, state: null });
    expect(initialCheck(async () => fonts)).toEqual({ canCheck: true, state: null });
    expect(afterCheck('installed')).toEqual({ canCheck: true, state: 'installed' });
    expect(afterCheck('missing')).toEqual({ canCheck: true, state: 'missing' });
    expect(afterCheck('unavailable')).toEqual({ canCheck: false, state: null });
  });
});
