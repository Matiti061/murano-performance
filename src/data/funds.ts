import { blockOf, FUND_GUESS, LIB_BASE } from './club';
import { plain } from './libSearch';
import { fundOf } from './objectives';
import type { Exercise, PlanDoc } from './types';

export const NO_FUND = 'Sin fundamento definido';
/** Juego global o reducido que no apunta a un fundamento en particular. */
const PLAY = 'Juego';
const PLAY_GROUPS = ['Ejercicios globales', 'Juegos reducidos'];

/** Grupos de la biblioteca que dicen cómo se entrena, no qué se entrena. */
const GENERIC = new Set(['Ejercicios analíticos', 'Ejercicios sintéticos', 'Ejercicios globales', 'Juegos reducidos']);
const specific = (f?: string) => (f && !GENERIC.has(f) ? [f] : []);

const WORDS: [string, RegExp][] = [
  ['Saque', /\bsaques?\b|\bsacar\b|\bservicios?\b/],
  ['Recepción', /\brecepcion|\brecib|\bantebrazo|\bmancheta/],
  ['Armado', /\barmad|\barmar\b|\bcolocacion|\blevantad|\bdedos\b/],
  ['Ataque', /\bataque|\batac|\bremat/],
  ['Bloqueo', /\bbloque/],
  ['Defensa', /\bdefens|\bdefend/],
  ['Cobertura', /\bcobertura|\bcubrir/],
  ['Transición', /\btransicion|\bcontraataque/],
];

const named = (text: string) => WORDS.filter(([, re]) => re.test(text)).map(([f]) => f);

type Lib = Map<string, Exercise>;
/** Ejercicios de la biblioteca por nombre. Los del club pisan a los de base. */
export function libByName(own: Exercise[]): Lib {
  return new Map([...LIB_BASE, ...own].map((x) => [plain(x.name).trim(), x]));
}

/**
 * Qué se entrenó en un ejercicio de la sesión: su fundamento en la biblioteca, si no
 * su título o su objetivo, si no el bloque, después los objetivos técnicos de la sesión y, al final,
 * «Juego» cuando es global o reducido.
 */
function fundsOfRow(p: PlanDoc, row: string, lib: Lib): string[] {
  const title = plain((p.cells[`${row}|t`] ?? '').trim().split('\n')[0]).trim();
  const guess = FUND_GUESS[blockOf(row)];
  const block = specific(guess);
  const x = lib.get(title);
  const own = specific(x?.fundamento);
  if (own.length) return own;
  if (block[0] === 'Activación') return block;
  const said = named(title);
  if (said.length) return said;
  const aim = named(plain(x?.objective ?? ''));
  if (aim.length) return aim;
  if (block.length) return block;
  const goals = [...new Set(p.obj.tec.map(fundOf))];
  if (goals.length) return goals;
  return [PLAY_GROUPS.includes(x?.fundamento || guess) ? PLAY : NO_FUND];
}

/** Minutos por fundamento de una sesión, contando solo los bloques indicados. */
export function fundMinutes(p: PlanDoc, blocks: string[], lib: Lib): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(p.cells)) {
    if (!k.endsWith('|m')) continue;
    const row = k.slice(0, -2);
    const min = parseInt(v, 10) || 0;
    if (min <= 0 || !blocks.includes(blockOf(row))) continue;
    const list = fundsOfRow(p, row, lib);
    list.forEach((f) => (out[f] = (out[f] ?? 0) + min / list.length));
  }
  return out;
}
