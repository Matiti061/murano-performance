// Jugadas animadas de los ejercicios base («Ver jugada»). Van aparte del dibujo:
// así el dibujo fijo, la impresión y el PDF no cambian. Metros, igual que en draw.ts.

import type { CourtView, Exercise } from './types';

type Point = [x: number, y: number];

export interface PlayStep {
  /** Qué pasa en este paso, en una frase corta. */
  text: string;
  /** Hasta dónde va cada jugador que se mueve y cada balón (`ball`, `ball2`…). */
  to?: Record<string, Point>;
  /** Cuánto dura el movimiento, en milisegundos. */
  ms?: number;
}

export interface Play {
  view: CourtView;
  /** Posición inicial de nuestro equipo; la clave es la letra o número del jugador. */
  own: Record<string, Point>;
  /** Rival. Si repite una letra o número nuestro, la clave lleva una R delante, que no se muestra: `R1`. */
  rival?: Record<string, Point>;
  /** Balones; las claves empiezan con `ball`. */
  balls?: Record<string, Point>;
  cones?: Point[];
  steps: PlayStep[];
}

/** La clave es el nombre exacto del ejercicio base. */
const PLAYS: Record<string, Play> = {
  'Cambios de posición del 5-1': {
    view: 'full',
    own: { O: [1.6, 11], P: [4.5, 12], C: [7.4, 12], L: [1.6, 16], P2: [4.5, 16.4], A: [7.4, 19] },
    balls: { ball: [8.2, 18.8] },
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
    balls: { ball: [6.8, 7.4] },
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
  'Recepción con armador que entra desde atrás': {
    view: 'full',
    own: { O: [0.8, 11], C: [2.5, 10.4], P: [6.9, 14.2], P2: [1.6, 14.8], L: [4.4, 15.4], A: [8.3, 16.4] },
    rival: { R1: [1.5, -1] },
    balls: { ball: [2.3, -1] },
    steps: [
      { text: 'El armador (A) está en zona 1 y se esconde detrás del punta (P). Reciben P, el líbero (L) y el otro punta (P2).' },
      { text: 'Con el golpe del saque, y nunca antes, A sale por fuera de P hacia la red.', to: { ball: [4.4, 14.5], A: [8.3, 12] }, ms: 1500 },
      {
        text: 'L pasa el balón a la red y A llega a armar. Los atacantes se abren para tomar carrera.',
        to: { ball: [5.9, 9.8], A: [6.7, 10.3], O: [0.3, 12.4], C: [3, 12.4], P: [8.4, 12.6] },
        ms: 1500,
      },
      {
        text: 'Atacan los tres: el opuesto (O) por zona 4, el central (C) por el medio y P por zona 2. Esta vez A le arma a C.',
        to: { ball: [4.5, 9.4], C: [3.9, 10.2], O: [1.1, 10.3], P: [8.2, 10.3] },
        ms: 1000,
      },
      { text: 'C termina la jugada. Después se practica lo mismo con A en zonas 6 y 5.', to: { ball: [2.6, 4.2] }, ms: 700 },
    ],
  },
  'Salir de la rotación difícil': {
    view: 'full',
    own: { A: [7.8, 16.6], '5': [1.6, 14.8], '6': [4.5, 15.4], '4': [0.8, 11.8], C: [2.5, 10.4], O: [7.8, 12.4] },
    rival: { R1: [1.6, -1], R2: [1.6, 7], R3: [4.5, 7.4], R4: [7.4, 7], R5: [7.4, 2.5], R6: [4.5, 1.6] },
    balls: { ball: [2.4, -1] },
    steps: [
      { text: 'El equipo recibe siempre en esta rotación. Antes del saque acuerdan la jugada más segura.' },
      { text: 'Saca el 1 rival y el armador (A) sale corriendo desde el fondo.', to: { ball: [4.5, 14.5], R1: [1.6, 2.5], A: [6.4, 13] }, ms: 1500 },
      { text: 'El 6 pasa el balón alto para darle tiempo a A, que llega a la red.', to: { ball: [5.7, 9.8], A: [6.5, 10.3], '4': [0.4, 12.6], C: [3, 11.8] }, ms: 1500 },
      {
        text: 'A juega lo acordado: balón alto al 4. Los demás se acercan a cubrir.',
        to: { ball: [1.4, 9.5], '4': [1, 10.3], C: [2.9, 11.3], '5': [1.4, 13], '6': [3.8, 13.8], R2: [1.5, 8.2], R3: [3.2, 7.4] },
        ms: 1500,
      },
      { text: 'El 4 ataca en diagonal. Si es punto, suma una jugada ganada.', to: { ball: [7.9, 5.6] }, ms: 700 },
      { text: 'Con 2 ganadas de cada 3 pasan a la rotación siguiente. Si no, corrigen una sola cosa y repiten.' },
    ],
  },
  'Defensa con el 6 atrás': {
    view: 'full',
    own: { '4': [1.6, 10], '3': [4.5, 10], '2': [7.7, 10], '5': [1.6, 15.2], '6': [4.5, 17], '1': [7.6, 14.8] },
    rival: { R4: [7.6, 7.2] },
    balls: { ball: [8.4, 7], ball2: [8.4, 6.3], ball3: [6.8, 7] },
    steps: [
      { text: 'El rival va a atacar por su zona 4. Cada defensor parte en su base.' },
      {
        text: 'Se mueven todos a la vez: el 3 cierra el bloqueo con el 2, el 4 baja a los 3 m, el 1 entra a la colocada y el 6 corre a cubrir la línea.',
        to: { '3': [6.4, 9.8], '2': [7.7, 9.8], '4': [2.4, 12], '1': [7, 12.4], '6': [7.4, 17] },
        ms: 1500,
      },
      { text: 'Si coloca por encima del bloqueo, la toma el 1.', to: { ball: [6.9, 11.5] }, ms: 1000 },
      { text: 'Si ataca por la línea, defiende el 6 en el fondo.', to: { ball2: [8.4, 16.4] }, ms: 800 },
      { text: 'Si ataca en diagonal, defiende el 5. La diagonal corta es del 4.', to: { ball3: [2.3, 14.4] }, ms: 800 },
    ],
  },
  'Armar y correr a cubrir': {
    view: 'full',
    own: { '6': [5.6, 15.4], A: [5.8, 10.2], P: [0.6, 12.8] },
    rival: { E: [2.4, 7.4] },
    balls: { ball: [6.4, 15.2], ball2: [3.2, 7.2] },
    cones: [[3.2, 12]],
    steps: [
      { text: 'El armador (A) espera en la red y el punta (P) está abierto. El cono marca dónde hay que cubrir.' },
      { text: 'El 6 pasa el balón al armador.', to: { ball: [5.2, 9.6] }, ms: 1000 },
      { text: 'A arma alto a zona 4 y sale corriendo enseguida, sin quedarse mirando.', to: { ball: [1.9, 9.5], P: [1.2, 10.4], A: [4, 12] }, ms: 1400 },
      { text: 'Toca el cono y se queda bajo, con los brazos listos.' },
      { text: 'El entrenador (E) lanza otro balón, como si volviera del bloqueo.', to: { ball2: [3.6, 11.1] }, ms: 700 },
      { text: 'A lo levanta alto y vuelve a la red para repetir.', to: { ball2: [5, 9.7], A: [5.8, 10.2] }, ms: 1300 },
    ],
  },
  'El central bloquea y sale rápido': {
    view: 'full',
    own: { '4': [1, 10], C: [4.4, 10], A: [5.8, 10.2], E: [6.6, 16.2] },
    balls: { ball: [7.4, 16] },
    steps: [
      { text: 'El central (C) parte en el medio y el entrenador (E) tiene el balón.' },
      { text: 'C corre a la punta y bloquea junto al 4.', to: { C: [2.4, 9.8], '4': [1, 9.8] }, ms: 1000 },
      { text: 'Apenas cae, sale de frente hacia la línea de 3 m.', to: { C: [3.4, 12.8] }, ms: 1000 },
      { text: 'E lanza el balón al armador (A) y C ya viene de vuelta a la red.', to: { ball: [5.2, 9.5], C: [3.7, 11.4] }, ms: 1100 },
      { text: 'C salta al lado de A para atacar un primer tiempo: armado corto y rápido.', to: { ball: [4.6, 9.4], C: [4, 10.2] }, ms: 500 },
      { text: 'Ataca antes de que se forme el bloqueo rival.', to: { ball: [3.2, 4.4] }, ms: 600 },
    ],
  },
  'Pasar, armar y seguir el balón': {
    view: 'full',
    own: { '1': [5, 15.8], '2': [6.2, 10.4], '3': [1.4, 10.8], '4': [5, 17.8] },
    rival: { E: [3, 6.6] },
    balls: { ball: [3.8, 6.4] },
    steps: [
      { text: 'El 1 recibe, el 2 arma y el 3 espera en la punta. El 4 está en la fila.' },
      { text: 'El entrenador (E) lanza el balón por encima de la red al 1.', to: { ball: [4.7, 14.9] }, ms: 1100 },
      { text: 'El 1 pasa al 2 y corre detrás de su pase.', to: { ball: [5.7, 9.7], '1': [5.6, 12.6] }, ms: 1200 },
      { text: 'El 2 arma al 3 y va hacia la punta. El 1 queda de armador.', to: { ball: [2.1, 10.1], '2': [3.6, 11.6], '1': [6.2, 10.4] }, ms: 1300 },
      {
        text: 'El 3 atrapa el balón y lo lleva a la fila. El 2 toma la punta y el 4 entra a recibir.',
        to: { ball: [2.4, 17.2], '3': [3.2, 17.6], '2': [1.4, 10.8], '4': [5, 15.8] },
        ms: 1800,
      },
      { text: 'Cada uno avanzó un puesto y se vuelve a empezar.', to: { '3': [5, 17.8], ball: [4.2, 17.4] }, ms: 700 },
    ],
  },
  'Saque, recepción y tres opciones': {
    view: 'full',
    own: { A: [5.8, 10.2], '4': [0.6, 12.4], C: [2.8, 12.4], '2': [8.6, 12.4], '5': [1.6, 15], '6': [4.5, 15.6], '1': [7.4, 15] },
    rival: { R1: [3.4, -1] },
    balls: { ball: [4.2, -1] },
    steps: [
      { text: 'Reciben el 5, el 6 y el 1. Atacan el 4, el central (C) y el 2.' },
      { text: 'Saca el 1 rival y el balón va al 6.', to: { ball: [4.5, 14.7] }, ms: 1400 },
      { text: 'Buen pase al armador (A). El central es el primero en partir.', to: { ball: [5.2, 9.5], C: [3.3, 11.3] }, ms: 1200 },
      { text: 'C salta y llama la atención del bloqueo. El 4 y el 2 llegan por las puntas: A tiene tres opciones.', to: { C: [4, 10.2], '4': [1.2, 10.4], '2': [8.3, 10.4] }, ms: 1000 },
      { text: 'Esta vez arma hacia atrás, al 2, que queda con menos bloqueo.', to: { ball: [7.5, 9.4] }, ms: 800 },
      { text: 'El 2 ataca. En los saques siguientes se reparte: cada atacante debe hacer al menos dos ataques.', to: { ball: [2.4, 4] }, ms: 700 },
    ],
  },
};

/** Jugada animada de un ejercicio, si la tiene. */
export const playOf = (x: Exercise): Play | undefined => (x.base ? PLAYS[x.name] : undefined);
