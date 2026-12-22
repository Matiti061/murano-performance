import type { Backend } from './backend';
import { buildBackup, importAsNewTeam, parseBackup } from './backup';
import { getLocalBackend } from './store';
import { COLLECTIONS, type CollectionMap, type CollectionName, type ID, type Team } from './types';

/** Equipos guardados en este dispositivo (modo local). */
export async function localTeams(): Promise<Team[]> {
  const local = await getLocalBackend();
  return local.teams();
}

/** Copia un equipo local a otro backend (normalmente la nube). Devuelve el id nuevo. */
export async function copyLocalTeam(teamId: ID, target: Backend): Promise<ID> {
  const local = await getLocalBackend();
  const team = local.teams().find((t) => t.id === teamId);
  if (!team) throw new Error('team not found');
  const data = {} as { [K in CollectionName]: CollectionMap[K][] };
  for (const coll of COLLECTIONS) (data as Record<string, unknown>)[coll] = local.read(teamId, coll);
  // Pasamos por el mismo limpiador que la importación de archivos
  const backup = parseBackup(JSON.stringify(buildBackup(team, data)));
  return importAsNewTeam(target, backup);
}
