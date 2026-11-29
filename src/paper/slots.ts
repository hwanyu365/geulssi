import type { PhotoResult } from './detect';

export type PagePhoto = Extract<PhotoResult, { ok: true }>;
export type Slots = Record<number, PagePhoto>;

/** 사진을 쪽에 놓는다. 이미 찬 쪽이면 replace 를 받기 전까지 그대로 두고 duplicate 로 묻는다. */
export function placePhoto(slots: Slots, photo: PagePhoto, replace?: boolean): { slots: Slots; duplicate?: number } {
  if (slots[photo.page] && replace === undefined) return { slots, duplicate: photo.page };
  if (slots[photo.page] && !replace) return { slots };
  return { slots: { ...slots, [photo.page]: photo } };
}
