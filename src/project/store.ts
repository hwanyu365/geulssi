import type { Project } from './project';

const DB = 'geulssi';
const STORE = 'projects';

export interface ProjectStore {
  list(): Promise<Project[]>;
  get(id: string): Promise<Project | undefined>;
  put(p: Project): Promise<void>;
  remove(id: string): Promise<void>;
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
    const req = factory.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    db = await done(req);
  } catch {
    return null;
  }
  const tx = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
  return {
    list: () => done(tx('readonly').getAll() as IDBRequest<Project[]>),
    get: (id) => done(tx('readonly').get(id) as IDBRequest<Project | undefined>),
    put: async (p) => {
      await done(tx('readwrite').put(p));
    },
    remove: async (id) => {
      await done(tx('readwrite').delete(id));
    },
  };
}
