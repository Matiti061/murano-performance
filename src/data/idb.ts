// Almacén clave-valor mínimo sobre IndexedDB, con respaldo en localStorage
// si IndexedDB no está disponible (algunos modos privados).

const DB_NAME = 'murano-voley';
const STORE = 'kv';

export interface KV {
  getAll(): Promise<Map<string, unknown>>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB bloqueada'));
  });
}

class IdbKV implements KV {
  constructor(private db: IDBDatabase) {}

  getAll(): Promise<Map<string, unknown>> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const out = new Map<string, unknown>();
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          out.set(String(cursor.key), cursor.value);
          cursor.continue();
        } else resolve(out);
      };
      req.onerror = () => reject(req.error);
    });
  }

  private run(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => void): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, mode);
      fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  set(key: string, value: unknown) {
    return this.run('readwrite', (s) => s.put(value, key));
  }

  del(key: string) {
    return this.run('readwrite', (s) => s.delete(key));
  }
}

class LocalStorageKV implements KV {
  private prefix = 'mv:';
  async getAll() {
    const out = new Map<string, unknown>();
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(this.prefix)) {
        try {
          out.set(k.slice(this.prefix.length), JSON.parse(localStorage.getItem(k) || 'null'));
        } catch {
          /* valor corrupto: se ignora */
        }
      }
    }
    return out;
  }
  async set(key: string, value: unknown) {
    localStorage.setItem(this.prefix + key, JSON.stringify(value));
  }
  async del(key: string) {
    localStorage.removeItem(this.prefix + key);
  }
}

export async function openKV(): Promise<KV> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('sin IndexedDB');
    return new IdbKV(await openDB());
  } catch {
    return new LocalStorageKV();
  }
}

/** Pide al navegador que no borre los datos por falta de uso (clave en iPhone/Safari). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* no soportado */
  }
  return false;
}
