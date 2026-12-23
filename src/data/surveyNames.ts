import type { Player, WellnessResponse } from './types';

// Nombres en la encuesta por link: el jugador escribe el suyo y, si está en el
// plantel, lo elige de las sugerencias. Después se une lo escrito con el plantel.

type P = Pick<Player, 'id' | 'name' | 'number'>;

export const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Identificador de quien escribió su nombre sin elegirlo de la lista: el mismo nombre responde una sola vez. */
export const writtenId = (name: string) => `n-${plain(name).replace(/ /g, '-').slice(0, 60)}`;

/** Plantel que se publica con la encuesta mientras está abierta: id → nombre. */
export function surveyRoster(players: P[]): Record<string, string> {
  const twin = (p: P) => players.some((x) => x.id !== p.id && plain(x.name) === plain(p.name));
  return Object.fromEntries(players.map((p) => [p.id, twin(p) && p.number !== undefined ? `${p.name} (Nº ${p.number})` : p.name]));
}

/** Nombres del plantel que calzan con lo escrito (cada palabra es el comienzo de una del nombre). */
export function suggest(roster: Record<string, string>, text: string): [string, string][] {
  const words = plain(text).split(' ').filter(Boolean);
  if (words.join('').length < 2) return [];
  return Object.entries(roster)
    .filter(([, name]) => {
      const n = plain(name).split(' ');
      return words.every((w) => n.some((x) => x.startsWith(w)));
    })
    .sort((a, b) => a[1].localeCompare(b[1], 'es'))
    .slice(0, 6);
}

/** Une las respuestas con el plantel. Si un nombre escrito calza con un solo jugador, es de ese jugador. */
export function matchResponses(list: WellnessResponse[], players: P[]): WellnessResponse[] {
  const byId = new Map(players.map((p) => [p.id, p]));
  const taken = new Set(list.map((r) => r.playerId).filter((id) => byId.has(id)));
  return list.map((r) => {
    const known = byId.get(r.playerId);
    if (known) return { ...r, name: known.name };
    const words = plain(r.name).split(' ').filter(Boolean);
    const exact = players.filter((p) => plain(p.name) === words.join(' '));
    const hits = exact.length ? exact : players.filter((p) => words.length > 0 && words.every((w) => plain(p.name).split(' ').includes(w)));
    if (hits.length !== 1 || taken.has(hits[0].id)) return r;
    taken.add(hits[0].id);
    return { ...r, playerId: hits[0].id, name: hits[0].name };
  });
}
