import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { newProject } from '../../src/project/project';
import { OPEN_WAIT_MS, openStore, persist, removeFrom, type ProjectStore } from '../../src/project/store';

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

const openV1 = (factory: IDBFactory) =>
  new Promise<IDBDatabase>((resolve) => {
    const req = factory.open('geulssi', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('projects', { keyPath: 'id' }).put(newProject({ id: 'a', name: '하나', mode: 'normal', now: '2026-11-29T10:00:00.000Z' }));
    req.onsuccess = () => resolve(req.result);
  });

const settle = <T>(p: Promise<T>) => Promise.race([p.then((v) => ({ v })), new Promise<'pending'>((r) => setTimeout(() => r('pending'), 50))]);

describe('다른 탭이 쥔 저장소', () => {
  it('TC#94 이전 버전 연결이 열려 있으면 막혔음을 알리고, 그 연결이 닫히면 열려 작업이 남아 있다', async () => {
    const factory = new IDBFactory();
    const old = await openV1(factory);
    let blocked = 0;
    const opening = openStore(factory, { onBlocked: () => blocked++ });

    expect(await settle(opening)).toBe('pending');
    expect(blocked).toBe(1);

    old.close();
    const store = (await opening)!;
    expect((await store.list()).map((p) => p.id)).toEqual(['a']);
  });

  it('TC#95 다른 연결이 버전을 올리려 하면 닫히며 알리고, 그 뒤 저장·조회는 예외 대신 실패한다', async () => {
    const factory = new IDBFactory();
    let closed = 0;
    const store = (await openStore(factory, { onClosed: () => closed++ }))!;

    const next = factory.open('geulssi', 3);
    const upgraded = await new Promise<IDBDatabase>((resolve, reject) => {
      next.onsuccess = () => resolve(next.result);
      next.onerror = () => reject(next.error);
      next.onblocked = () => reject(new Error('blocked'));
    });
    upgraded.close();
    expect(closed).toBe(1);

    const p = newProject({ id: 'b', name: '둘', mode: 'normal', now: '2026-11-29T10:00:00.000Z' });
    expect(await persist(store, p)).toBe(false);
    await expect(store.list()).rejects.toBeTruthy();
    await expect(store.getDraft('b')).rejects.toBeTruthy();
    expect(await removeFrom(store, [p], p.id)).toEqual({ ok: false, projects: [p] });
  });
});

describe('오래 걸리는 저장소 열기', () => {
  it('TC#96 앞선 열기가 막혀 줄을 선 열기도 시간 안에 끝나지 않으면 기다림을 알리고, 그 안에 열리면 알리지 않는다', async () => {
    expect(OPEN_WAIT_MS).toBe(1500);
    const factory = new IDBFactory();
    const old = await openV1(factory);
    void openStore(factory);
    let waited = 0;
    const queued = openStore(factory, { onBlocked: () => waited++, waitMs: 30 });
    expect(await settle(queued)).toBe('pending');
    expect(waited).toBe(1);
    old.close();
    expect(await queued).not.toBeNull();
    expect(waited).toBe(1);

    let quick = 0;
    await openStore(new IDBFactory(), { onBlocked: () => quick++, waitMs: 30 });
    await new Promise((r) => setTimeout(r, 60));
    expect(quick).toBe(0);
  });
});
