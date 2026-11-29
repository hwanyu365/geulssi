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

export async function openStore(factory: IDBFactory | undefined): Promise<ProjectStore | null> {
  if (!factory) return null;
  let db: IDBDatabase;
  try {
    const req = factory.open(DB, 2);
    req.onupgradeneeded = () => {
      const names = req.result.objectStoreNames;
      if (!names.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
      if (!names.contains(DRAFTS)) req.result.createObjectStore(DRAFTS, { keyPath: 'projectId' });
    };
    db = await done(req);
  } catch {
    return null;
  }
  const tx = (mode: IDBTransactionMode, name = STORE) => db.transaction(name, mode).objectStore(name);
  return {
    list: () => done(tx('readonly').getAll() as IDBRequest<Project[]>),
    get: (id) => done(tx('readonly').get(id) as IDBRequest<Project | undefined>),
    put: async (p) => {
      await done(tx('readwrite').put(p));
    },
    remove: async (id) => {
      await done(tx('readwrite').delete(id));
    },
    getDraft: (projectId) => done(tx('readonly', DRAFTS).get(projectId)),
    putDraft: async (d) => {
      await done(tx('readwrite', DRAFTS).put(d));
    },
    removeDraft: async (projectId) => {
      await done(tx('readwrite', DRAFTS).delete(projectId));
    },
  };
}
