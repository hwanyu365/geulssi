export type Os = 'windows' | 'mac' | 'android' | 'ios';

export const OS_NAME: Record<Os, string> = { windows: 'Windows', mac: 'macOS', android: '안드로이드', ios: 'iPhone·iPad' };

export function detectOs(userAgent: string, maxTouchPoints: number): Os {
  if (/Android/i.test(userAgent)) return 'android';
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  if (/Macintosh|Mac OS X/i.test(userAgent)) return maxTouchPoints > 1 ? 'ios' : 'mac';
  return 'windows';
}

export const GUIDES: Record<Os, { install: string[]; remove: string[] }> = {
  windows: {
    install: ['받은 OTF 파일을 오른쪽 클릭해요.', '"설치"를 눌러요.'],
    remove: ['설정 → 개인 설정 → 글꼴에서 폰트를 골라요.', '"제거"를 눌러요.'],
  },
  mac: {
    install: ['받은 OTF 파일을 두 번 클릭해요.', '서체 관리자에서 "설치"를 눌러요.'],
    remove: ['서체 관리자에서 폰트를 골라요.', '"제거"를 눌러요.'],
  },
  android: {
    install: ['안드로이드는 운영체제에 폰트를 직접 설치할 수 없어요.', '폰트 파일을 불러올 수 있는 앱(문서·디자인 앱)에서 OTF 를 불러와 써요.'],
    remove: ['폰트를 불러온 앱에서 지워요.'],
  },
  ios: {
    install: ['iPhone·iPad 는 파일에서 바로 설치할 수 없어요.', '폰트 설치를 지원하는 앱으로 OTF 를 설치해요.'],
    remove: ['설정 → 일반 → 서체에서 폰트를 골라 지워요.'],
  },
};

export type InstallState = 'installed' | 'missing' | 'unavailable';
export type QueryLocalFonts = () => Promise<readonly { postscriptName: string }[]>;

/** 설치된 폰트 목록은 읽기만 하고 기기 밖으로 보내지 않는다. */
export async function checkInstalled(query: QueryLocalFonts | undefined, postScriptName: string): Promise<InstallState> {
  if (!query) return 'unavailable';
  try {
    const fonts = await query();
    return fonts.some((f) => f.postscriptName === postScriptName) ? 'installed' : 'missing';
  } catch {
    return 'unavailable';
  }
}

export interface CheckView {
  canCheck: boolean;
  state: Exclude<InstallState, 'unavailable'> | null;
}

export const initialCheck = (query: QueryLocalFonts | undefined): CheckView => ({ canCheck: query !== undefined, state: null });

export const afterCheck = (result: InstallState): CheckView => (result === 'unavailable' ? { canCheck: false, state: null } : { canCheck: true, state: result });
