import type { Backend, TeamInput, Unsub } from './backend';
import { openKV, type KV } from './idb';
import { COLLECTIONS, type CollectionMap, type CollectionName, type ID, type Team } from './types';
import { uid } from '../lib/util';

type Listener = (docs: unknown[]) => void;

/**
 * Backend local: todo vive en memoria y se persiste en IndexedDB
 * (una entrada por equipo+colección) con escritura diferida.
 */
export class LocalBackend implements Backend {
  readonly kind: 'local' | 'cloud' = 'local';
  private data = new Map<string, Map<ID, { id: ID }>>();
  private snapshots = new Map<string, unknown[]>();
  private listeners = new Map<string, Set<Listener>>();
  private dirty = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;

  constructor(private kv: KV) {}

  static async open(): Promise<LocalBackend> {
    return LocalBackend.load(await openKV());
  }

  /** Abre lo guardado en `kv`. Devuelve la misma clase desde la que se llama (el club de prueba la extiende). */
  static async load<T extends LocalBackend>(this: new (kv: KV) => T, kv: KV): Promise<T> {
    const backend = new this(kv);
    const all = await kv.getAll();
    for (const [key, value] of all) {
      if (!Array.isArray(value)) continue;
      const map = new Map<ID, { id: ID }>();
      for (const doc of value) if (doc && typeof doc.id === 'string') map.set(doc.id, doc);
      backend.data.set(key, map);
    }
    const flush = () => void backend.flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
    return backend;
  }

  // ---- núcleo ----

  protected bucket(key: string) {
    let map = this.data.get(key);
    if (!map) {
      map = new Map();
      this.data.set(key, map);
    }
    return map;
  }

  private snapshot(key: string): unknown[] {
    let snap = this.snapshots.get(key);
    if (!snap) {
      snap = Array.from(this.data.get(key)?.values() ?? []);
      this.snapshots.set(key, snap);
    }
    return snap;
  }

  protected changed(key: string) {
    if (this.closed) return;
    this.snapshots.delete(key);
    this.dirty.add(key);
    const snap = this.snapshot(key);
    this.listeners.get(key)?.forEach((l) => l(snap));
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), 250);
  }

  /** Deja de guardar: lo pendiente se descarta, y también lo que una pantalla alcance a mandar al cerrarse. */
  discard() {
    this.closed = true;
    clearTimeout(this.timer);
    this.dirty.clear();
    this.data.clear();
    this.snapshots.clear();
    this.listeners.clear();
  }

  async flush() {
    clearTimeout(this.timer);
    const keys = Array.from(this.dirty);
    this.dirty.clear();
    await Promise.all(
      keys.map((key) => {
        const map = this.data.get(key);
        return map && map.size > 0 ? this.kv.set(key, Array.from(map.values())) : this.kv.del(key);
      }),
    );
  }

  protected listen(key: string, cb: Listener): Unsub {
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set();
      this.listeners.set(key, set);
    }
    set.add(cb);
    queueMicrotask(() => cb(this.snapshot(key)));
    return () => set!.delete(cb);
  }

  // ---- equipos ----

  watchTeams(cb: (teams: Team[]) => void): Unsub {
    return this.listen('teams', cb as Listener);
  }

  async createTeam(input: TeamInput): Promise<Team> {
    const now = Date.now();
    const team: Team = { id: uid(), name: input.name, categories: input.categories, season: input.season, createdAt: now, updatedAt: now };
    this.bucket('teams').set(team.id, team);
    this.changed('teams');
    return team;
  }

  async updateTeam(id: ID, patch: Partial<Team>) {
    const map = this.bucket('teams');
    const team = map.get(id) as Team | undefined;
    if (!team) return;
    map.set(id, { ...team, ...patch, updatedAt: Date.now() } as Team);
    this.changed('teams');
  }

  async deleteTeam(id: ID) {
    this.bucket('teams').delete(id);
    this.changed('teams');
    for (const coll of COLLECTIONS) {
      const key = `${id}:${coll}`;
      this.data.delete(key);
      this.changed(key);
    }
    await this.flush();
  }

  // ---- colecciones ----

  watch<K extends CollectionName>(
    teamId: ID,
    coll: K,
    cb: (docs: CollectionMap[K][]) => void,
    _onError?: (e: Error) => void,
    category?: string,
  ): Unsub {
    if (category === undefined) return this.listen(`${teamId}:${coll}`, cb as Listener);
    let last: unknown[] | null = null;
    let filtered: CollectionMap[K][] = [];
    return this.listen(`${teamId}:${coll}`, (docs) => {
      if (docs !== last) {
        last = docs;
        filtered = (docs as CollectionMap[K][]).filter((d) => (d as { category?: string }).category === category);
      }
      cb(filtered);
    });
  }

  async put<K extends CollectionName>(teamId: ID, coll: K, doc: CollectionMap[K]) {
    const key = `${teamId}:${coll}`;
    this.bucket(key).set(doc.id, doc);
    this.changed(key);
  }

  async putMany<K extends CollectionName>(teamId: ID, coll: K, docs: CollectionMap[K][]) {
    const key = `${teamId}:${coll}`;
    const map = this.bucket(key);
    for (const doc of docs) map.set(doc.id, doc);
    this.changed(key);
  }

  async remove<K extends CollectionName>(teamId: ID, coll: K, id: ID) {
    const key = `${teamId}:${coll}`;
    if (this.bucket(key).delete(id)) this.changed(key);
  }

  /** Lectura directa (para exportar o migrar a la nube). */
  read<K extends CollectionName>(teamId: ID, coll: K): CollectionMap[K][] {
    return this.snapshot(`${teamId}:${coll}`) as CollectionMap[K][];
  }

  teams(): Team[] {
    return this.snapshot('teams') as Team[];
  }

  /** Clubes con algo guardado (uno recién creado y vacío no cuenta). */
  withContent(): Team[] {
    return this.teams().filter((t) => COLLECTIONS.some((coll) => this.read(t.id, coll).length > 0));
  }
  hasContent() {
    return this.withContent().length > 0;
  }
}
