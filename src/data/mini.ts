// Minivóley: bloques de la sesión, medidas de juego, objetivos y ejercicios base.
// Las medidas de 3 vs 3 y 4 vs 4 son las del reglamento de minivóley (FIVB);
// las de 1 vs 1 y 2 vs 2 son una sugerencia, porque el reglamento no las define.

import type { Drawing, Exercise, Shape } from './types';

export const isMini = (category: string) => /^mini/i.test(category.trim());

export const MINI_TOP: [string, string][] = [
  ['mact', 'Juego de activación'],
  ['mbal', 'Juego con balón'],
  ['mtec', 'Técnica jugada'],
];
export const MINI_GAMES: [string, string][] = [
  ['m11', '1 contra 1'],
  ['m22', '2 contra 2'],
  ['m33', '3 contra 3'],
  ['m44', '4 contra 4'],
];
export const MINI_END: [string, string][] = [
  ['mfin', 'Juego final'],
  ['mcal', 'Vuelta a la calma y conversación'],
];
export const MINI_ROWS = [...MINI_TOP, ...MINI_GAMES, ...MINI_END];

/** Medidas que se muestran junto a cada juego reducido. */
export const MINI_SPEC: Record<string, string> = {
  m11: 'Sugerencia: cancha 9 × 3 m · red a 1,80 m (hasta 9 años) o 2,00 m (9 a 12)',
  m22: 'Sugerencia: cancha 9 × 4,5 m · red a 1,80 m (hasta 9 años) o 2,00 m (9 a 12)',
  m33: 'Cancha 12 × 4,5 m (o 9 × 4,5 m) · red a 2,10 m · balón liviano (220 g) · partidos de 8 a 10 min',
  m44: 'Cancha 12 × 6 m · red a 1,80 m (hasta 9 años) o 2,00 m (9 a 12) · balón de 240 g',
};

/** Qué escribir en cada bloque. */
export const MINI_HINT: Record<string, string> = {
  mact: 'Ej. persecución o relevo corto',
  mbal: 'Ej. lanzar y atrapar en parejas',
  mtec: 'Ej. toque de dedos con blanco',
  m11: 'Escribe el juego y su regla',
  m22: 'Escribe el juego y su regla',
  m33: 'Ej. vale doble si hay 3 toques',
  m44: 'Ej. en rombo, con un niño de árbitro',
  mfin: 'Ej. torneo corto con equipos mezclados',
  mcal: 'Ej. ¿qué aprendimos hoy?',
};

/** Filas de la mensual y la semanal que no corresponden a esta edad. */
export const MINI_SKIP = ['arm_arm', 'bloqueo', 'g_bloqueo'];

export const MINI_OBJ_TEC = [
  'Moverse y ubicarse bajo el balón',
  'Lanzar y atrapar',
  'Toque de dedos',
  'Golpe de antebrazos',
  'Saque por abajo',
  'Enviar el balón al campo contrario',
  'Coordinación general',
];
export const MINI_OBJ_TAC = [
  'Seguir el vuelo del balón y anticiparse',
  'Buscar el espacio libre',
  'Avisar y decidir quién toca',
  'Ayudar al compañero con un segundo toque',
  'Jugar a tres toques',
  'Respetar las reglas y al rival',
  'Arbitrar y anotar',
];

// ---------------- Ejercicios base, con dibujo ----------------

type S = Shape extends infer T ? (T extends Shape ? Omit<T, 'id'> : never) : never;
const pl = (team: 'A' | 'B', label: string, x: number, y: number): S => ({ t: 'player', team, label, x, y });
const ball = (x: number, y: number): S => ({ t: 'ball', x, y });
const cone = (x: number, y: number): S => ({ t: 'cone', x, y });
const pass = (x1: number, y1: number, x2: number, y2: number): S => ({ t: 'arrow', kind: 'ball', x1, y1, x2, y2 });
const move = (x1: number, y1: number, x2: number, y2: number): S => ({ t: 'arrow', kind: 'move', x1, y1, x2, y2 });
/** Conos en las esquinas de una cancha de `w` × `l` metros, centrada en la red. */
const field = (w: number, l: number): S[] => [-1, 1].flatMap((sx) => [-1, 1].map((sy) => cone(4.5 + (sx * w) / 2, 9 + (sy * l) / 2)));
const draw = (...shapes: S[]): Drawing => ({ view: 'full', shapes: shapes.map((s, i) => ({ ...s, id: `m${i}` }) as Shape) });

export const MINI_LIB: Partial<Exercise>[] = [
  {
    name: 'Aplaude y atrapa',
    fundamento: 'Activación',
    objective: 'Seguir el balón con la vista y ubicarse debajo',
    desc: 'En parejas, uno lanza el balón alto y el otro aplaude antes de atraparlo sobre la frente. Lo devuelve lanzando con las dos manos.',
    players: 'Parejas',
    materials: '1 balón liviano por pareja',
    minutes: 8,
    volume: '4 rondas de 1 min',
    intensity: 'Baja',
    cues: 'Primero los pies, después las manos.',
    variants: 'Más fácil: atrapar después de un bote. Más difícil: tocar el suelo antes de atrapar.',
    progressions: 'Atrapar → atrapar y lanzar rápido → toque de dedos.',
    drawing: draw(pl('A', '1', 2.5, 12), pl('A', '2', 2.5, 16), ball(3.2, 12), pass(2.5, 12.8, 2.5, 15.1), pl('A', '3', 6.5, 12), pl('A', '4', 6.5, 16), ball(7.2, 12), pass(6.5, 12.8, 6.5, 15.1)),
  },
  {
    name: 'Relevo del balón',
    fundamento: 'Activación',
    objective: 'Entrar en calor cooperando con el equipo',
    desc: 'Equipos de 3 o 4 detrás de un cono. Cada uno corre con el balón, rodea el cono de adelante, vuelve y se lo entrega al siguiente.',
    players: '6 a 16',
    materials: 'Conos, 1 balón por equipo',
    minutes: 8,
    volume: '4 a 6 relevos cortos',
    intensity: 'Media',
    cues: 'Frenar con las rodillas flexionadas.',
    variants: 'Más fácil: sin balón. Más difícil: volver haciendo autopases atrapados.',
    progressions: 'Correr → correr y lanzar → correr y lanzar por sobre la red.',
    drawing: draw(pl('A', '1', 2.5, 16), pl('A', '2', 2.5, 17.3), cone(2.5, 11.5), ball(3.2, 16), move(2, 15.2, 2, 11.8), pl('B', '1', 6.5, 16), pl('B', '2', 6.5, 17.3), cone(6.5, 11.5), ball(7.2, 16), move(6, 15.2, 6, 11.8)),
  },
  {
    name: 'Dedos a la canasta',
    fundamento: 'Armado',
    objective: 'Aprender el toque de dedos con un blanco',
    desc: 'Un niño lanza suave desde cerca. El otro se ubica bajo el balón y con toque de dedos lo envía al compañero que hace una canasta con los brazos.',
    players: 'Tríos',
    materials: '1 balón liviano por trío',
    minutes: 10,
    volume: '6 toques y cambio de lugar',
    intensity: 'Baja',
    cues: 'Manos sobre la frente; estirar piernas y brazos juntos.',
    variants: 'Más fácil: atrapar arriba y empujar. Más difícil: dar un paso al lado antes del toque.',
    progressions: 'Atrapar y empujar → toque de dedos → dos toques seguidos entre compañeros.',
    drawing: draw(pl('A', '1', 2, 14), pl('A', '2', 5, 15.5), pl('A', '3', 6.5, 11), ball(2.6, 13.5), pass(2.8, 14.3, 4.1, 15.1), pass(5.3, 14.7, 6.2, 11.9)),
  },
  {
    name: 'Antebrazos con un bote',
    fundamento: 'Recepción',
    objective: 'Formar la plataforma y dirigir el balón',
    desc: 'En parejas, uno lanza para que el balón dé un bote. El otro avanza, junta los brazos y lo devuelve con los antebrazos para que su pareja lo atrape.',
    players: 'Parejas',
    materials: '1 balón liviano por pareja',
    minutes: 10,
    volume: '8 repeticiones y cambio de rol',
    intensity: 'Baja',
    cues: 'Brazos estirados y juntos; empujar con las piernas.',
    variants: 'Más fácil: el balón se lanza muy cerca. Más difícil: sin bote.',
    progressions: 'Con bote → sin bote → balón lanzado por sobre la red.',
    drawing: draw(pl('A', '1', 4.5, 11), pl('A', '2', 4.5, 16.5), ball(5.2, 11), pass(4.2, 11.8, 4.2, 14.3), move(4.8, 15.8, 4.8, 14.6)),
  },
  {
    name: 'Saque por abajo, paso a paso',
    fundamento: 'Saque',
    objective: 'Pasar el balón al otro lado con un saque por abajo',
    desc: 'Cada niño saca por abajo desde cerca de la red. Si pasa el balón, retrocede un paso; si no, avanza uno. Los del frente atrapan y sacan de vuelta.',
    players: '4 a 12',
    materials: 'Balones livianos, conos',
    minutes: 10,
    volume: '10 saques por niño',
    intensity: 'Baja',
    cues: 'Balón quieto delante de la mano que golpea; pie contrario adelante.',
    variants: 'Más fácil: lanzar con una mano. Más difícil: apuntar a un cono.',
    progressions: 'Que pase la red → que caiga adentro → dirigirlo a una zona.',
    drawing: draw(...field(6, 12), pl('A', '1', 3, 12.5), pl('A', '2', 6, 12.5), pl('B', '1', 3, 5), pl('B', '2', 6, 5), ball(3.6, 12), pass(3, 11.7, 3, 6), move(6, 13.3, 6, 14.6)),
  },
  {
    name: '1 contra 1: busca el espacio',
    fundamento: 'Juegos reducidos',
    objective: 'Mirar al rival y enviar el balón donde no está',
    desc: 'En una cancha angosta, cada niño puede atrapar y lanzar o tocar el balón. Es punto cuando cae en el campo contrario. Se juega a 5 puntos y se cambia de rival.',
    players: 'Parejas',
    materials: '1 balón por pareja, conos, red o cuerda',
    minutes: 10,
    volume: 'Partidos a 5 puntos',
    intensity: 'Media',
    cues: 'Después de enviar, volver al centro.',
    variants: 'Más fácil: permitir un bote. Más difícil: solo toque de dedos.',
    progressions: 'Atrapar y lanzar → autopase y envío → un solo toque.',
    drawing: draw(...field(3, 9), pl('A', '1', 4, 12), pl('B', '1', 5, 6.5), ball(4.6, 11.5), pass(3.8, 11.2, 3.5, 5.3), move(4.6, 12.5, 4.6, 11.9)),
  },
  {
    name: '2 contra 2: tú y yo',
    fundamento: 'Juegos reducidos',
    objective: 'Cooperar: que los dos toquen el balón',
    desc: 'Antes de enviar el balón al otro lado, los dos compañeros deben tocarlo. El primer toque se puede atrapar. El que no recibe se acerca a ayudar.',
    players: '4',
    materials: '1 balón, conos, red o cuerda',
    minutes: 10,
    volume: 'Partidos de 4 min',
    intensity: 'Media',
    cues: 'Avisar «mía» y mirar al compañero.',
    variants: 'Más fácil: atrapar todos los toques. Más difícil: no se puede atrapar.',
    progressions: 'Atrapar el primero → atrapar solo el segundo → sin atrapar.',
    drawing: draw(...field(4.5, 9), pl('A', '1', 3.3, 12.3), pl('A', '2', 5.8, 10.6), pl('B', '1', 3.3, 6), pl('B', '2', 5.8, 6), ball(3.4, 11.3), pass(3.9, 11.9, 5, 10.9), pass(5.6, 9.8, 4.5, 5.8)),
  },
  {
    name: '3 contra 3: tres toques valen doble',
    fundamento: 'Juegos reducidos',
    objective: 'Construir la jugada con tres toques',
    desc: 'Se juega 3 contra 3 con saque desde cerca. El punto vale uno; si el equipo usó los tres toques, vale dos. Los puestos rotan en cada saque.',
    players: '6 (hasta 6 por equipo, con cambios)',
    materials: 'Balón liviano, conos, red',
    minutes: 10,
    volume: '1 o 2 partidos de 4 a 5 min',
    intensity: 'Media',
    cues: 'Primer toque alto y al centro.',
    variants: 'Más fácil: atrapar el segundo toque. Más difícil: el tercer toque es con salto.',
    progressions: 'Atrapar el segundo → tres toques libres → tres toques con ataque.',
    drawing: draw(...field(4.5, 12), pl('A', '1', 4.5, 13.7), pl('A', '2', 3, 10.8), pl('A', '3', 6, 10.8), pl('B', '1', 4.5, 4.3), pl('B', '2', 3, 7.2), pl('B', '3', 6, 7.2), ball(4.6, 12.7), pass(4.2, 12.9, 3.3, 11.6), pass(3.7, 10.6, 5.3, 10.6), pass(6.1, 10, 5, 5)),
  },
  {
    name: '4 contra 4 en rombo',
    fundamento: 'Juegos reducidos',
    objective: 'Ocupar la cancha y reconocer quién recibe',
    desc: 'Se parte en rombo: uno cerca de la red, dos a los lados y uno atrás. Los tres de atrás reciben y buscan al que está en la red. Se rota en cada saque.',
    players: '8 (hasta 8 por equipo, con cambios)',
    materials: 'Balón, conos, red',
    minutes: 12,
    volume: '2 partidos de 5 a 6 min',
    intensity: 'Media',
    cues: 'Mirar al que saca y avisar antes de tocar.',
    variants: 'Más fácil: saque lanzado. Más difícil: el saque se dirige a una zona.',
    progressions: 'Saque lanzado → saque por abajo → jugar a tres toques.',
    drawing: draw(...field(6, 12), pl('A', '1', 4.5, 14), pl('A', '2', 6.5, 12.2), pl('A', '3', 4.5, 10), pl('A', '4', 2.5, 12.2), pl('B', '1', 4.5, 4), pl('B', '2', 2.5, 5.8), pl('B', '3', 4.5, 8), pl('B', '4', 6.5, 5.8), ball(5.2, 13.6), pass(4.9, 13.2, 4.7, 10.9)),
  },
  {
    name: 'Festival con árbitros',
    fundamento: 'Juegos reducidos',
    objective: 'Competir respetando reglas, rivales y árbitros',
    desc: 'Partidos cortos en varias canchas. El equipo que espera arbitra y anota. Al terminar se rota de cancha y de rol, y los equipos se saludan.',
    players: '9 a 18',
    materials: 'Balones, conos, redes o cuerdas, hoja para anotar',
    minutes: 15,
    volume: 'Partidos de 4 min',
    intensity: 'Media',
    cues: 'El árbitro explica la falta antes de cobrarla.',
    variants: 'Más fácil: 2 contra 2. Más difícil: 4 contra 4.',
    progressions: 'Arbitra el entrenador → arbitran con ayuda → arbitran solos.',
    drawing: draw(...field(4.5, 12), pl('A', '1', 4.5, 13.5), pl('A', '2', 3.2, 11), pl('A', '3', 5.8, 11), pl('B', '1', 4.5, 4.5), pl('B', '2', 3.2, 7), pl('B', '3', 5.8, 7), pl('B', 'ARB', 8.2, 9.9), ball(4.5, 12.4)),
  },
];
