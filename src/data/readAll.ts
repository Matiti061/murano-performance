import type { Backend } from './backend';
import { COLLECTIONS, type CollectionMap, type CollectionName, type ID } from './types';

type All = { [K in CollectionName]: CollectionMap[K][] };

/**
 * Lee todas las colecciones del club (todas las categorías) una sola vez.
 * En la nube las pide al servidor, porque la copia del dispositivo puede tener solo
 * las categorías que se abrieron; sin conexión usa esa copia, salvo que se pida `fresh`.
 */
export async function readAll(backend: Backend, teamId: ID, fresh = false): Promise<All> {
  if (backend.list) {
    try {
      const lists = await Promise.all(COLLECTIONS.map((coll) => backend.list!(teamId, coll)));
      return Object.fromEntries(COLLECTIONS.map((coll, i) => [coll, lists[i]])) as unknown as All;
    } catch (e) {
      if (fresh || (e as { code?: string }).code !== 'unavailable') throw e;
    }
  }
  return Promise.all(
    COLLECTIONS.map(
      (coll) =>
        new Promise<[CollectionName, unknown[]]>((resolve, reject) => {
          let unsub: (() => void) | undefined;
          let done = false;
          unsub = backend.watch(
            teamId,
            coll,
            (docs) => {
              if (done) return;
              done = true;
              resolve([coll, docs]);
              queueMicrotask(() => unsub?.());
            },
            (e) => {
              if (!done) reject(e);
            },
          );
          if (done) unsub();
        }),
    ),
  ).then((pairs) => Object.fromEntries(pairs) as All);
}
