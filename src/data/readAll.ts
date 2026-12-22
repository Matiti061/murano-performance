import type { Backend } from './backend';
import { COLLECTIONS, type CollectionMap, type CollectionName, type ID } from './types';

/** Lee todas las colecciones del club (todas las categorías) una sola vez. */
export function readAll(backend: Backend, teamId: ID): Promise<{ [K in CollectionName]: CollectionMap[K][] }> {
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
  ).then((pairs) => Object.fromEntries(pairs) as { [K in CollectionName]: CollectionMap[K][] });
}
