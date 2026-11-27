/**
 * Programas salvos no celular (IndexedDB). Funciona offline.
 *
 * Se o navegador não deixar usar o IndexedDB (modo anônimo antigo, armazenamento
 * bloqueado), cai para a memória: o app funciona, mas avisa que não vai salvar.
 */
import type { Program } from '../core/ast';

export interface StoredProgram {
  id: string;
  program: Program;
  createdAt: number;
  updatedAt: number;
}

export interface ProgramStore {
  /** false: está guardando só na memória (perde ao fechar). */
  readonly persistent: boolean;
  list(): Promise<StoredProgram[]>;
  get(id: string): Promise<StoredProgram | undefined>;
  put(record: StoredProgram): Promise<void>;
  remove(id: string): Promise<void>;
}

const DB_NAME = 'logica-em-fluxo';
const STORE = 'programs';

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('IndexedDB bloqueado'));
    // Alguns navegadores nunca respondem quando o armazenamento está bloqueado.
    setTimeout(() => reject(new Error('IndexedDB não respondeu')), 4000);
  });
}

class IdbStore implements ProgramStore {
  readonly persistent = true;
  constructor(private readonly db: IDBDatabase) {}

  async list(): Promise<StoredProgram[]> {
    const all = await request(this.db.transaction(STORE).objectStore(STORE).getAll() as IDBRequest<StoredProgram[]>);
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  get(id: string): Promise<StoredProgram | undefined> {
    return request(this.db.transaction(STORE).objectStore(STORE).get(id) as IDBRequest<StoredProgram | undefined>);
  }

  async put(record: StoredProgram): Promise<void> {
    const tx = this.db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(record);
    await done(tx);
  }

  async remove(id: string): Promise<void> {
    const tx = this.db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    await done(tx);
  }
}

export class MemoryStore implements ProgramStore {
  readonly persistent = false;
  private readonly data = new Map<string, StoredProgram>();

  async list(): Promise<StoredProgram[]> {
    return [...this.data.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }
  async get(id: string): Promise<StoredProgram | undefined> {
    return this.data.get(id);
  }
  async put(record: StoredProgram): Promise<void> {
    this.data.set(record.id, structuredClone(record));
  }
  async remove(id: string): Promise<void> {
    this.data.delete(id);
  }
}

export async function openStore(): Promise<ProgramStore> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('sem IndexedDB');
    return new IdbStore(await openDb());
  } catch {
    return new MemoryStore();
  }
}

// ---- Último programa aberto (só conveniência: se falhar, abre a lista) ----

const LAST_KEY = 'logica-em-fluxo:ultimo-programa';

export function getLastOpened(): string | null {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}

export function setLastOpened(id: string | null): void {
  try {
    if (id) localStorage.setItem(LAST_KEY, id);
    else localStorage.removeItem(LAST_KEY);
  } catch {
    // sem localStorage: tudo bem, só não lembra o último
  }
}
