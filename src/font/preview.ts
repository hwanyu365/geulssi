export interface FontSet<F> {
  add(face: F): unknown;
  delete(face: F): unknown;
}

export interface Resources<W extends { terminate(): void }, F> {
  worker?: W;
  urls: string[];
  face?: F;
}

export function release<W extends { terminate(): void }, F>(r: Resources<W, F>, fonts: FontSet<F>, revoke: (url: string) => void) {
  r.worker?.terminate();
  r.urls.forEach(revoke);
  if (r.face) fonts.delete(r.face);
  r.worker = undefined;
  r.urls = [];
  r.face = undefined;
}

/** 미리보기 폰트 로드가 끝났을 때 그 빌드가 아직 현재 빌드인지 보고, 아니면 버린다. */
export function adoptFace<W extends { terminate(): void }, F>(r: Resources<W, F>, worker: W, face: F, fonts: FontSet<F>): boolean {
  if (r.worker !== worker) return false;
  fonts.add(face);
  r.face = face;
  return true;
}

/** 미리보기 폰트를 로드하고, 그 빌드가 현재 빌드일 때만 성공·실패를 알린다. */
export async function watchPreview<W extends { terminate(): void }, F>(
  r: Resources<W, F>,
  worker: W,
  face: F,
  load: () => Promise<unknown>,
  fonts: FontSet<F>,
  on: { loaded(): void; failed(): void },
): Promise<void> {
  try {
    await load();
  } catch {
    if (r.worker === worker) on.failed();
    return;
  }
  if (adoptFace(r, worker, face, fonts)) on.loaded();
}
