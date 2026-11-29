import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { newProject } from '../../src/project/project';
import { openStore } from '../../src/project/store';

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
});
