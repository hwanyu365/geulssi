import type { Draft } from './draft';
import type { Project } from './project';

const DB = 'geulssi';
const STORE = 'projects';
const DRAFTS = 'drafts';

export interface ProjectStore {
  list(): Promise<Project[]>;
  get(id: string): Promise<Project | undefined>;
  put(p: Project): Promise<void>;
  remove(id: string): Promise<void>;
  getDraft(projectId: string): Promise<unknown>;
  putDraft(d: Draft): Promise<void>;
  removeDraft(projectId: string): Promise<void>;
}

const done = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

export async function persist(store: ProjectStore | null, p: Project): Promise<boolean> {
  if (!store) return false;
  try {
    await store.put(p);
    return true;
  } catch {
    return false;
  }
}

export async function removeFrom(store: ProjectStore | null, projects: Project[], id: string): Promise<{ ok: boolean; projects: Project[] }> {
  try {
    await store?.remove(id);
    return { ok: true, projects: projects.filter((p) => p.id !== id) };
  } catch {
    return { ok: false, projects };
  }
}

export const OPEN_WAIT_MS = 1500;

export interface StoreEvents {
  onBlocked?: () => void;
  onClosed?: () => void;
  waitMs?: number;
}

export async function openStore(factory: IDBFactory | undefined, events: StoreEvents = {}): Promise<ProjectStore | null> {
  if (!factory) return null;
  let db: IDBDatabase;
  try {
    const req = factory.open(DB, 2);
    req.onupgradeneeded = () => {
      const names = req.result.objectStoreNames;
      if (!names.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
      if (!names.contains(DRAFTS)) req.result.createObjectStore(DRAFTS, { keyPath: 'projectId' });
    };
    let told = false;
    const tell = () => {
      if (told) return;
      told = true;
      events.onBlocked?.();
    };
    req.onblocked = tell;
    // 앞선 버전 올림이 막혀 줄을 선 요청에는 blocked 이벤트가 오지 않는다.
    const timer = setTimeout(tell, events.waitMs ?? OPEN_WAIT_MS);
    try {
      db = await done(req);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
  db.onversionchange = () => {
    db.close();
    events.onClosed?.();
  };
  const tx = (mode: IDBTransactionMode, name = STORE) => db.transaction(name, mode).objectStore(name);
  return {
    list: async () => done(tx('readonly').getAll() as IDBRequest<Project[]>),
    get: async (id) => done(tx('readonly').get(id) as IDBRequest<Project | undefined>),
    put: async (p) => {
      await done(tx('readwrite').put(p));
    },
    remove: async (id) => {
      await done(tx('readwrite').delete(id));
    },
    getDraft: async (projectId) => done(tx('readonly', DRAFTS).get(projectId)),
    putDraft: async (d) => {
      await done(tx('readwrite', DRAFTS).put(d));
    },
    removeDraft: async (projectId) => {
      await done(tx('readwrite', DRAFTS).delete(projectId));
    },
  };
}
