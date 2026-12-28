// Horario fijo de entrenamientos del club: qué días, a qué hora y en qué cancha entrena
// cada categoría. Lo carga el supervisor en Ajustes; de aquí salen la hora y la cancha
// de cada sesión nueva y los entrenamientos sin planificar del calendario.

import type { ClubSchedule, PlanDoc, TrainSlot } from './types';

export const emptySchedule = (): ClubSchedule => ({ name: '', from: '', to: '', slots: [] });

/** Entrenamientos de una categoría, de lunes a domingo. */
export const slotsOf = (s: ClubSchedule | undefined, cat: string): TrainSlot[] =>
  (s?.slots ?? []).filter((x) => x.cat === cat).sort((a, b) => a.day - b.day || a.from.localeCompare(b.from));

/**
 * Entrenamiento de una categoría en una fecha. Devuelve `null` si ese día no entrena y
 * `undefined` si el horario no dice nada (otra época del año o categoría sin horario).
 */
export function slotOn(s: ClubSchedule | undefined, cat: string, iso: string): TrainSlot | null | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!s || !m || (s.from && iso < s.from) || (s.to && iso > s.to)) return undefined;
  const own = slotsOf(s, cat);
  if (!own.length) return undefined;
  const day = (new Date(+m[1], +m[2] - 1, +m[3]).getDay() + 6) % 7;
  return own.find((x) => x.day === day) ?? null;
}

/** «16:00 a 17:15 · Cancha 2» */
export const slotLabel = (x: Pick<TrainSlot, 'from' | 'to' | 'place'>) => [x.to ? `${x.from} a ${x.to}` : x.from, x.place].filter(Boolean).join(' · ');

/** Pone en la sesión la hora y la cancha que le tocan según el horario. */
export function atSlot(p: PlanDoc, s: ClubSchedule | undefined): PlanDoc {
  const x = p.kind === 'session' ? slotOn(s, p.category, p.date) : null;
  return x ? { ...p, tStart: x.from, tEnd: x.to, place: x.place } : p;
}

/** La sesión todavía tiene la hora del horario (o ninguna): si cambia de día, la hora la sigue. */
export function followsSchedule(p: PlanDoc, s: ClubSchedule | undefined) {
  if (!p.tStart && !p.tEnd) return true;
  const x = slotOn(s, p.category, p.date);
  return Boolean(x && x.from === p.tStart && x.to === p.tEnd);
}

// ---------------- Pegar el horario escrito ----------------

const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** «U16 Damas G1», «u16 g1 damas» y «U16 G1 Damas» son la misma categoría. */
const catKey = (t: string) =>
  plain(t)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .sort()
    .join(' ');
const DAY = /^\s*(lun(?:es)?|mar(?:tes)?|mie(?:rcoles)?|jue(?:ves)?|vie(?:rnes)?|sab(?:ado)?|dom(?:ingo)?)\b[\s.:,;·|-]*/i;
const DAY3 = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
const TIMES = /(\d{1,2})[:.](\d{2})(?:\s*(?:hrs?\.?|h)?\s*(?:-|–|—|a|hasta)\s*(\d{1,2})[:.](\d{2}))?(?:\s*(?:hrs?\b\.?|h\b))?/i;

export interface ParsedSchedule {
  slots: TrainSlot[];
  /** Nombres que no son categorías del club, con sus líneas. */
  unknown: [string, number][];
  /** Líneas que no se entendieron. */
  bad: string[];
}

/**
 * Lee un horario escrito con un entrenamiento por línea: «Lunes · 16:00 a 17:15 · U13 Mixto · Cancha 2».
 * El día también puede ir solo, como título de las líneas que siguen.
 */
export function parseSchedule(text: string, categories: string[]): ParsedSchedule {
  const byKey = new Map(categories.map((c) => [catKey(c), c]));
  const slots: TrainSlot[] = [];
  const unknown = new Map<string, number>();
  const bad: string[] = [];
  let day = -1;
  for (const raw of text.normalize('NFC').split(/\r?\n/)) {
    let line = raw.trim();
    if (!line) continue;
    // Sin tildes el texto mide lo mismo, así que el largo encontrado sirve para cortar la línea
    const d = DAY.exec(plain(line));
    if (d) {
      day = DAY3.indexOf(d[1].slice(0, 3).toLowerCase());
      line = line.slice(d[0].length);
      if (!line) continue;
    }
    const h = TIMES.exec(line);
    const hm = (a?: string, b?: string) => (a && b && +a < 24 && +b < 60 ? `${a.padStart(2, '0')}:${b}` : '');
    const from = hm(h?.[1], h?.[2]);
    const to = hm(h?.[3], h?.[4]);
    if (!h || !from || day < 0 || (h[3] && (!to || to <= from))) {
      bad.push(raw.trim());
      continue;
    }
    const parts = `${line.slice(0, h.index)}|${line.slice(h.index + h[0].length)}`
      .split(/[·|;,\t]|\s[-–—]\s/)
      .map((x) => x.replace(/^[\s:–—-]+|[\s:–—-]+$/g, ''))
      .filter(Boolean);
    const i = parts.findIndex((x) => byKey.has(catKey(x)));
    if (i < 0) {
      if (parts[0]) unknown.set(parts[0], (unknown.get(parts[0]) ?? 0) + 1);
      else bad.push(raw.trim());
      continue;
    }
    const place = parts.filter((_, j) => j !== i).join(', ').slice(0, 60);
    const x: TrainSlot = { cat: byKey.get(catKey(parts[i]))!, day, from, to, place: place.charAt(0).toUpperCase() + place.slice(1) };
    // Una línea repetida se cuenta una vez
    if (!slots.some((y) => y.cat === x.cat && y.day === x.day && y.from === x.from)) slots.push(x);
  }
  return { slots, unknown: [...unknown], bad };
}

/** Limpia un horario que viene de un respaldo. */
export function cleanSchedule(v: unknown): ClubSchedule | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const o = v as Record<string, unknown>;
  const str = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');
  const date = (x: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(str(x, 10)) ? str(x, 10) : '');
  const time = (x: unknown) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(str(x, 5)) ? str(x, 5) : '');
  const slots = (Array.isArray(o.slots) ? o.slots : [])
    .slice(0, 400)
    .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
    .map((x) => ({ cat: str(x.cat, 80), day: Number(x.day), from: time(x.from), to: time(x.to), place: str(x.place, 60) }))
    .filter((x) => x.cat && x.from && Number.isInteger(x.day) && x.day >= 0 && x.day <= 6);
  return { name: str(o.name, 60), from: date(o.from), to: date(o.to), slots };
}
