// Jugadas animadas de los ejercicios base («Ver jugada»). Van aparte del dibujo:
// así el dibujo fijo, la impresión y el PDF no cambian. Metros, igual que en draw.ts.

import type { CourtView, Exercise } from './types';

type Point = [x: number, y: number];

export interface PlayStep {
  /** Qué pasa en este paso, en una frase corta. */
  text: string;
  /** Hasta dónde va cada jugador que se mueve (y el balón, con la clave `ball`). */
  to?: Record<string, Point>;
  /** Cuánto dura el movimiento, en milisegundos. */
  ms?: number;
}

export interface Play {
  view: CourtView;
  /** Posición inicial de nuestro equipo; la clave es la letra o número del jugador. */
  own: Record<string, Point>;
  rival?: Record<string, Point>;
  ball?: Point;
  steps: PlayStep[];
}

/** La clave es el nombre exacto del ejercicio base. */
const PLAYS: Record<string, Play> = {
  'Cambios de posición del 5-1': {
    view: 'full',
    own: { O: [1.6, 11], P: [4.5, 12], C: [7.4, 12], L: [1.6, 16], P2: [4.5, 16.4], A: [7.4, 19] },
    ball: [8.2, 18.8],
    steps: [
      { text: 'Antes del saque, todos respetan el orden de la rotación. Saca el armador (A).' },
      {
        text: 'Con el golpe del saque corren todos a la vez: el opuesto (O) cruza por delante y el punta (P) y el central (C) pasan por detrás.',
        to: { ball: [8.3, 3.4], O: [7.4, 10.4], P: [1.6, 12], C: [4.5, 12], A: [7.4, 16.6] },
        ms: 1900,
      },
      {
        text: 'Suben a la red, listos para bloquear: punta en 4, central en 3 y opuesto en 2.',
        to: { O: [7.4, 10], P: [1.6, 10], C: [4.5, 10], A: [7.4, 15.4] },
        ms: 900,
      },
      { text: 'Atrás quedan el líbero (L) en 5, el otro punta (P2) en 6 y el armador en 1. Ahora sí, a defender.' },
    ],
  },
  'Semicírculo de cobertura sin balón': {
    view: 'half',
    own: { '4': [1.4, 10.4], '3': [4.6, 10.2], A: [6.8, 11], '5': [1.2, 14.9], '6': [4.5, 17], '1': [7.6, 15.8] },
    steps: [
      { text: 'Cada uno parte en su puesto. El entrenador dice «¡cuatro!».' },
      {
        text: 'El 4 simula el ataque y los otros cinco corren a la vez hacia él.',
        to: { '4': [1.4, 9.8], '3': [3.2, 11.7], A: [4.3, 12.8], '5': [1.2, 12.7], '6': [3.2, 14.9], '1': [5.6, 14.7] },
        ms: 1500,
      },
      { text: 'Tres quedan cerca (3, A y 5) y dos más atrás (6 y 1). Todos quietos, bajos y con los brazos listos.' },
      {
        text: 'Vuelven a su puesto y esperan otra llamada.',
        to: { '4': [1.4, 10.4], '3': [4.6, 10.2], A: [6.8, 11], '5': [1.2, 14.9], '6': [4.5, 17], '1': [7.6, 15.8] },
        ms: 1500,
      },
      {
        text: 'Ahora dice «¡tres!». El semicírculo se arma detrás del 3.',
        to: { '3': [4.6, 9.8], '4': [2.7, 11.4], A: [6.4, 11.4], '6': [4.5, 13], '5': [2.4, 14.9], '1': [6.7, 14.9] },
        ms: 1500,
      },
      { text: 'Otra vez tres cerca (4, 6 y A) y dos más atrás (5 y 1).' },
    ],
  },
  'El que no bloquea también ataca': {
    view: 'full',
    own: { '4': [1.6, 10], '3': [4.6, 10], '2': [7.8, 10], '5': [1.6, 15.6], '6': [4.5, 16.8], '1': [7.8, 14.8] },
    rival: { E: [7.6, 7.4] },
    ball: [6.8, 7.4],
    steps: [
      { text: 'El entrenador (E) va a atacar desde la zona 4 rival.' },
      {
        text: 'El 3 se junta con el 2 para bloquear. El 4 no bloquea: baja a los 3 m y frena.',
        to: { '3': [6.5, 9.8], '2': [7.8, 9.8], '4': [2.2, 12.4] },
        ms: 1300,
      },
      { text: 'El balón pasa por el lado del bloqueo y el 4 lo defiende.', to: { ball: [2.7, 11.8] }, ms: 800 },
      {
        text: 'El 2 baja del bloqueo para armar. Mientras, el 4 se abre hacia fuera de la cancha.',
        to: { ball: [6, 10], '2': [6.6, 10.5], '3': [5.6, 12.4], '4': [0.4, 13.2] },
        ms: 1400,
      },
      {
        text: 'El 2 arma alto a la punta y el 4 corre a atacar. Sus compañeros se acercan a cubrir.',
        to: { ball: [1.5, 9.5], '4': [1.1, 10.2], '3': [3.1, 11.5], '5': [1.4, 13.2], '6': [3.8, 14.8] },
        ms: 1500,
      },
      { text: 'El 4 ataca: defendió y atacó en la misma jugada.', to: { ball: [6.8, 3.2] }, ms: 700 },
    ],
  },
};

/** Jugada animada de un ejercicio, si la tiene. */
export const playOf = (x: Exercise): Play | undefined => (x.base ? PLAYS[x.name] : undefined);
