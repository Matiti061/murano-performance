// Equipo en cancha para la pizarra digital: formaciones por zona y rotación.
// Metros: cancha 9 × 18, red en y = 9, campo propio abajo (zona 4 a la izquierda, zona 2 a la derecha).

import type { CourtView, Shape } from '../data/types';
import { uid } from './util';

type Pt = [number, number];
/** Un punto por zona, de la 1 a la 6. */
type Spots = [Pt, Pt, Pt, Pt, Pt, Pt];
type PlayerShape = Extract<Shape, { t: 'player' }>;

export interface Slot {
  label: string;
  setter?: boolean;
}

const BASE: Spots = [[7.5, 15.5], [7.5, 11], [4.5, 11], [1.5, 11], [1.5, 15.5], [4.5, 16]];

/** Para cambiar una formación basta con mover estos puntos. Se respeta el orden legal entre zonas. */
export const FORMATIONS: { id: string; name: string; hint: string; spots: Spots; rivalServes?: boolean }[] = [
  { id: 'base', name: 'Base', hint: 'Cada una en su zona', spots: BASE },
  {
    id: 'w',
    name: 'Recepción en W',
    hint: '5 reciben, zona 3 arma',
    spots: [[5.9, 15.7], [7.6, 12.6], [6, 9.9], [1.4, 12.6], [3.1, 15.7], [4.5, 13]],
    rivalServes: true,
  },
  {
    id: 'r3',
    name: 'Recepción con 3',
    hint: 'Reciben zonas 5, 6 y 1',
    spots: [[7.4, 14.8], [8.2, 10], [4.5, 10], [0.8, 10], [1.6, 14.8], [4.5, 15.4]],
    rivalServes: true,
  },
  {
    id: 'def',
    name: 'Defensa',
    hint: 'Ataque rival por su zona 4',
    spots: [[8.2, 13.8], [8.1, 9.7], [6.8, 9.7], [2.6, 11.8], [1.3, 14.8], [5, 17]],
  },
];

/** Puestos en un 5-1: armador en 1 y cada puesto frente a su par. */
export const POSITION_SIX: Slot[] = [{ label: 'A', setter: true }, { label: 'P' }, { label: 'C' }, { label: 'O' }, { label: 'P' }, { label: 'C' }];
export const NUMBER_SIX: Slot[] = ['1', '2', '3', '4', '5', '6'].map((label) => ({ label }));

/** Las seis propias ordenadas por zona, o null si no están las seis. */
export function sixOnCourt(shapes: Shape[]): PlayerShape[] | null {
  const own = shapes.filter((s): s is PlayerShape => s.t === 'player' && s.team === 'A' && s.z !== undefined);
  if (own.length !== 6) return null;
  const byZone = [1, 2, 3, 4, 5, 6].map((z) => own.find((s) => s.z === z));
  return byZone.every(Boolean) ? (byZone as PlayerShape[]) : null;
}

/** Ubica a los equipos en una formación. Si ya habían rotado, se mantiene la rotación. */
export function placeFormation(view: CourtView, formationId: string, six: Slot[], shapes: Shape[], relabel: boolean): Shape[] {
  const f = FORMATIONS.find((x) => x.id === formationId) ?? FORMATIONS[0];
  const now = sixOnCourt(shapes);
  const own = f.spots.map(([x, y], i): Shape => {
    const cur = now?.[i];
    if (cur && !relabel) return { ...cur, x, y };
    const z0 = cur?.z0 ?? i + 1;
    const slot = six[z0 - 1];
    return { t: 'player', id: cur?.id ?? uid(6), team: 'A', label: slot.label, x, y, z: i + 1, z0, ...(slot.setter ? { set: true } : {}) };
  });
  if (view === 'half') return own;
  const rival = BASE.map(([x, y], i): Shape => {
    const serving = f.rivalServes && i === 0;
    return { t: 'player', id: uid(6), team: 'B', label: String(i + 1), x: 9 - x, y: serving ? -1 : 18 - y };
  });
  return [...own, ...rival];
}

/**
 * Avanza una rotación (2→1, 1→6, 6→5…). Cada jugadora toma el lugar donde está la
 * de la zona siguiente, así se conserva la formación aunque se haya ajustado a mano.
 */
export function rotate(shapes: Shape[]): Shape[] | null {
  const six = sixOnCourt(shapes);
  if (!six) return null;
  return shapes.map((s) => {
    if (s.t !== 'player' || s.team !== 'A' || s.z === undefined) return s;
    const z = s.z === 1 ? 6 : s.z - 1;
    const { x, y } = six[z - 1];
    return { ...s, x, y, z };
  });
}
