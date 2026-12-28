import type { Backend } from './backend';
import { addToTeam, buildBackup, parseBackup } from './backup';
import { getLocalBackend } from './store';
import { COLLECTIONS, type CollectionMap, type CollectionName, type ID, type Team } from './types';

/** Equipos guardados en este dispositivo (modo local). */
export async function localTeams(): Promise<Team[]> {
  const local = await getLocalBackend();
  return local.withContent();
}

/** Copia los datos guardados sin cuenta en este dispositivo al club, a nombre de quien los copia. Devuelve cuántos agregó. */
export async function copyLocalTeam(localId: ID, target: Backend, clubId: ID, uid: string): Promise<number> {
  const local = await getLocalBackend();
  const team = local.teams().find((t) => t.id === localId);
  if (!team) throw new Error('team not found');
  const data = {} as { [K in CollectionName]: CollectionMap[K][] };
  for (const coll of COLLECTIONS) (data as Record<string, unknown>)[coll] = local.read(localId, coll);
  // Pasamos por el mismo limpiador que la importación de archivos
  const backup = parseBackup(JSON.stringify(buildBackup(team, data)));
  return addToTeam(target, clubId, backup, { uid, admin: false, members: [], own: true });
}
