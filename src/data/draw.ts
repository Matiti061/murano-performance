// Ayudas para escribir los dibujos de los ejercicios base. Metros: cancha 9 × 18,
// red en y = 9, campo propio abajo (zona 4 a la izquierda, zona 2 a la derecha).

import type { CourtView, Drawing, Shape } from './types';

export type S = Shape extends infer T ? (T extends Shape ? Omit<T, 'id'> : never) : never;
export const pl = (team: 'A' | 'B', label: string, x: number, y: number): S => ({ t: 'player', team, label, x, y });
export const ball = (x: number, y: number): S => ({ t: 'ball', x, y });
export const cone = (x: number, y: number): S => ({ t: 'cone', x, y });
export const pass = (x1: number, y1: number, x2: number, y2: number): S => ({ t: 'arrow', kind: 'ball', x1, y1, x2, y2 });
export const move = (x1: number, y1: number, x2: number, y2: number): S => ({ t: 'arrow', kind: 'move', x1, y1, x2, y2 });
export const text = (s: string, x: number, y: number): S => ({ t: 'text', text: s, x, y, color: '#0f2137' });
/** Conos en las esquinas de una cancha de `w` × `l` metros, centrada en la red. */
export const field = (w: number, l: number): S[] => [-1, 1].flatMap((sx) => [-1, 1].map((sy) => cone(4.5 + (sx * w) / 2, 9 + (sy * l) / 2)));
const make = (view: CourtView, shapes: S[]): Drawing => ({ view, shapes: shapes.map((s, i) => ({ ...s, id: `m${i}` }) as Shape) });
export const draw = (...shapes: S[]) => make('full', shapes);
export const half = (...shapes: S[]) => make('half', shapes);

/** Qué significan los colores, letras y flechas. */
export const DRAW_KEY =
  'Azul: equipo propio · Blanco: rival · E: entrenador · A: armador · P: punta · C: central · O: opuesto · L: líbero · Flecha cortada: balón · Flecha continua: jugador';
