import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { newProject } from '../../src/project/project';
import { openStore, persist, removeFrom, type ProjectStore } from '../../src/project/store';

describe('작업 저장소', () => {
  it('TC#27 저장소를 열 수 없으면 null, 열 수 있으면 저장·목록·지우기가 동작한다', async () => {
    expect(await openStore(undefined)).toBeNull();
    const broken = { open: () => { throw new Error('blocked'); } } as unknown as IDBFactory;
    expect(await openStore(broken)).toBeNull();

    const store = (await openStore(new IDBFactory()))!;
    expect(store).not.toBeNull();
    const a = newProject({ id: 'a', name: '하나', mode: 'normal', now: '2026-11-29T10:00:00.000Z' });
    const b = newProject({ id: 'b', name: '둘', mode: 'kid', now: '2026-11-29T11:00:00.000Z' });
    await store.put(a);
    await store.put(b);
    expect((await store.list()).map((p) => p.id).sort()).toEqual(['a', 'b']);
    expect(await store.get('b')).toEqual(b);
    await store.remove('a');
    expect((await store.list()).map((p) => p.id)).toEqual(['b']);
  });

  it('TC#60 저장·지우기가 실패하면 예외 대신 false 를 내고 실패한 지우기는 목록에서 빼지 않는다', async () => {
    const p = newProject({ id: 'a', name: '하나', mode: 'normal', now: '2026-11-29T10:00:00.000Z' });
    const failing: ProjectStore = {
      list: async () => [p],
      get: async () => p,
      put: async () => { throw new DOMException('full', 'QuotaExceededError'); },
      remove: async () => { throw new Error('closed'); },
      getDraft: async () => undefined,
      putDraft: async () => {},
      removeDraft: async () => {},
    };
    expect(await persist(failing, p)).toBe(false);
    expect(await removeFrom(failing, [p], p.id)).toEqual({ ok: false, projects: [p] });

    const store = (await openStore(new IDBFactory()))!;
    expect(await persist(store, p)).toBe(true);
    expect(await removeFrom(store, [p], p.id)).toEqual({ ok: true, projects: [] });
    expect(await persist(null, p)).toBe(false);
  });
});

describe('쓰던 회차 저장소', () => {
  it('TC#78 쓰던 회차를 넣고 꺼내고 지우며, 이전 버전 저장소의 작업이 남는다', async () => {
    const factory = new IDBFactory();
    const old = factory.open('geulssi', 1);
    old.onupgradeneeded = () => old.result.createObjectStore('projects', { keyPath: 'id' });
    await new Promise<void>((resolve) => {
      old.onsuccess = () => {
        const p = newProject({ id: 'a', name: '하나', mode: 'normal', now: '2026-11-29T10:00:00.000Z' });
        const tx = old.result.transaction('projects', 'readwrite');
        tx.objectStore('projects').put(p);
        tx.oncomplete = () => {
          old.result.close();
          resolve();
        };
      };
    });

    const store = (await openStore(factory))!;
    expect((await store.list()).map((p) => p.id)).toEqual(['a']);
    expect(await store.getDraft('a')).toBeUndefined();
    const draft = { projectId: 'a', roundNo: 1, source: 'write' as const, stage: 'write' as const, index: 0, round: { sentences: [], chars: ['가'] }, cells: [{ syllable: '가', bitmap: null }], savedAt: '2026-11-29T10:30:00.000Z' };
    await store.putDraft(draft);
    expect(await store.getDraft('a')).toEqual(draft);
    await store.removeDraft('a');
    expect(await store.getDraft('a')).toBeUndefined();
  });
});
