import type { Exercise } from './types';

/** Texto sin tildes ni mayúsculas, para comparar. */
export const plain = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Palabras que en la cancha se usan para lo mismo. La clave es lo que escribe el entrenador, sin tildes y en singular. */
const SAME: Record<string, string[]> = {
  remate: ['remat', 'ataque', 'atacante'],
  rematar: ['remat', 'ataque', 'atacante'],
  rematador: ['remat', 'atacante'],
  rematadora: ['remat', 'atacante'],
  ataque: ['ataque', 'remat', 'atacante'],
  atacar: ['ataque', 'atac', 'remat'],
  colocador: ['colocador', 'armador'],
  colocadora: ['colocador', 'armador'],
  colocacion: ['colocacion', 'armado'],
  colocar: ['colocacion', 'armado'],
  levantador: ['levantador', 'armador'],
  levantadora: ['levantador', 'armador'],
  levantada: ['levantada', 'armado'],
  armadora: ['armador'],
  armar: ['armar', 'armado'],
  servicio: ['servicio', 'saque'],
  sacar: ['sacar', 'saque'],
  recibir: ['recib', 'recepcion'],
  receptor: ['receptor', 'recepcion'],
  receptora: ['receptor', 'recepcion'],
  defender: ['defend', 'defensa'],
  bloquear: ['bloque'],
  bloqueador: ['bloque'],
  bloqueadora: ['bloque'],
  calentamiento: ['calentamiento', 'activacion', 'entrada en calor'],
  contraataque: ['contraataque', 'transicion'],
  mancheta: ['mancheta', 'antebrazo'],
  voleo: ['voleo', 'toque de dedos'],
  gym: ['gym', 'preparacion fisica'],
  gimnasio: ['gimnasio', 'preparacion fisica'],
  k1: ['k1', 'recepcion'],
  k2: ['k2', 'transicion', 'contraataque'],
};

/** Formas de buscar una palabra: ella misma, en singular y las que significan lo mismo. */
function forms(word: string): string[] {
  // "balones" → "balon", "remates" → "remate"
  const one = word.length > 4 ? word.replace(/([lnrd])es$/, '$1').replace(/s$/, '') : word;
  return SAME[word] ?? SAME[one] ?? [one];
}

/**
 * Busca en la biblioteca: no importan las tildes ni las mayúsculas, y tienen que estar
 * todas las palabras. Primero salen los que la llevan en el nombre y después los de ese fundamento.
 */
export function searchExercises(list: Exercise[], query: string): Exercise[] {
  const words = plain(query).split(/\s+/).filter(Boolean).map(forms);
  if (!words.length) return list;
  const every = (text: string) => words.every((f) => f.some((x) => text.includes(x)));
  const found: { x: Exercise; rank: number }[] = [];
  for (const x of list) {
    const name = plain(x.name);
    const group = plain(x.fundamento);
    const all = `${name} ${group} ${plain([x.objective, x.desc, x.cues, x.materials, x.author].join(' '))}`;
    if (every(all)) found.push({ x, rank: every(name) ? 0 : every(group) ? 1 : 2 });
  }
  return found.sort((a, b) => a.rank - b.rank).map((r) => r.x);
}

const TECNICA = ['Ejercicios analíticos', 'Saque', 'Recepción', 'Armado', 'Ataque', 'Bloqueo', 'Defensa'];
const SINTETICO = ['Ejercicios sintéticos', 'Cobertura', 'Transición', 'Sistemas de juego'];
const GLOBAL = ['Ejercicios globales', 'Sistemas de juego', 'Transición'];

/** Fundamentos de la biblioteca que corresponden a cada bloque de la sesión, el más propio primero. */
export const BLOCK_FUNDS: Record<string, string[]> = {
  tec1: TECNICA,
  tec2: TECNICA,
  act: ['Activación'],
  actb: ['Activación', ...TECNICA],
  sin1: SINTETICO,
  sin2: SINTETICO,
  sin3: SINTETICO,
  sin4: SINTETICO,
  alta: GLOBAL,
  sinp: GLOBAL,
  conp: GLOBAL,
  blo: ['Bloqueo'],
  gym: ['Preparación física'],
  mact: ['Activación'],
  mbal: ['Activación'],
  mtec: TECNICA,
  m11: ['Juegos reducidos'],
  m22: ['Juegos reducidos'],
  m33: ['Juegos reducidos'],
  m44: ['Juegos reducidos'],
  mfin: ['Juegos reducidos', 'Ejercicios globales'],
};

/** Ejercicios para un bloque, ordenados por cuánto le corresponden. */
export function forBlock(list: Exercise[], funds: string[]): Exercise[] {
  return list.filter((x) => funds.includes(x.fundamento)).sort((a, b) => funds.indexOf(a.fundamento) - funds.indexOf(b.fundamento));
}
