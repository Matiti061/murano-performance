// Estructura de la planificación de Murano Performance: categorías, filas de
// las tablas mensual/semanal/sesión, objetivos y utilidades de fechas.

import type { ClubEvent, ClubSchedule, DocKind, Exercise, Objectives, PlanDoc, PlanStatus, SessionEval, WellnessKind, WellnessResponse, Survey } from './types';
import { uid } from '../lib/util';
import { isMini, MINI_END, MINI_GAMES, MINI_LIB, MINI_OBJ_TAC, MINI_OBJ_TEC, MINI_ROWS, MINI_SKIP, MINI_TOP } from './mini';
import { BASE_EXTRAS } from './baseExtras';
import { BASE_MORE } from './baseMore';
import { stageObjectives } from './objectives';
import { atSlot, followsSchedule, slotOn } from './schedule';

// ---------------- Categorías del club ----------------

export const CAT_GROUPS: [string, string[]][] = [
  ['Minivoley', ['Minivoley']],
  ['U12', ['U12 G1 Damas', 'U12 G2 Damas']],
  ['U14', ['U14 G1 Damas', 'U14 G2 Damas', 'U14 Varones']],
  ['U16', ['U16 G1 Damas', 'U16 G2 Damas', 'U16 Varones']],
  ['U18', ['U18 G1 Damas', 'U18 G2 Damas', 'U18 Varones']],
  ['TC', ['TC Damas', 'TC Varones']],
];

/** Cómo se nombra al plantel según la categoría: jugadoras en damas, jugadores en las demás. */
export function playerWords(category: string) {
  const f = /damas|femenin/i.test(category);
  return f
    ? { one: 'jugadora', many: 'jugadoras', One: 'Jugadora', Many: 'Jugadoras', the: 'las', of: 'de las', a: 'una', o: 'a' }
    : { one: 'jugador', many: 'jugadores', One: 'Jugador', Many: 'Jugadores', the: 'los', of: 'de los', a: 'un', o: 'o' };
}

/** El club es uno solo; con cuenta, todos trabajan en él. */
export const CLUB_NAME = 'Murano Puerto Montt';

export const DEFAULT_CATEGORIES = CAT_GROUPS.flatMap((g) => g[1]);

// ---------------- Días y meses ----------------

export const DAYS7 = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS_JS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const p2 = (n: number) => String(n).padStart(2, '0');
export const isoDate = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const addDaysD = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const dShortDay = (d: Date) => `${d.getDate()} ${MES3[d.getMonth()]}`;
export const ymNow = () => {
  const d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
};
export function ymAdd(ym: string, n: number) {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  const d = new Date(+m[1], +m[2] - 1 + n, 1);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
}
export function monthLabel(ym: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(ym || '');
  return m && +m[2] >= 1 && +m[2] <= 12 ? `${cap(MESES[+m[2] - 1])} ${m[1]}` : 'Sin mes';
}
export function monthNum(ym: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(ym || '');
  return m ? +m[2] - 1 : -1;
}

export interface MonthWeek {
  n: number;
  mon: Date;
  sun: Date;
}

/** Semanas del mes: cada semana pertenece al mes de su jueves (criterio ISO). */
export function monthWeeks(ym: string): MonthWeek[] {
  const m = /^(\d{4})-(\d{2})$/.exec(ym || '');
  if (!m) return [];
  const y = +m[1];
  const mo = +m[2] - 1;
  const last = new Date(y, mo + 1, 0).getDate();
  const out: MonthWeek[] = [];
  for (let day = 1; day <= last; day++) {
    if (new Date(y, mo, day).getDay() === 4) out.push({ n: out.length + 1, mon: new Date(y, mo, day - 3), sun: new Date(y, mo, day + 3) });
  }
  return out;
}

export function weekRange(w: { mon: Date; sun: Date }) {
  const a = w.mon;
  const b = w.sun;
  return a.getMonth() === b.getMonth() ? `${a.getDate()} al ${dShortDay(b)}` : `${dShortDay(a)} al ${dShortDay(b)}`;
}

/** Semana ISO del año. */
export function isoWeek(d: Date) {
  const thu = addDaysD(d, 3 - ((d.getDay() + 6) % 7));
  const y = thu.getFullYear();
  return Math.ceil(((thu.getTime() - new Date(y, 0, 1).getTime()) / 864e5 + 1) / 7);
}

/** Dónde está "hoy": semana del mes, total de semanas, rango. */
export function weekInfo(d0: Date) {
  const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate());
  const wd = (d.getDay() + 6) % 7;
  const mon = addDaysD(d, -wd);
  const sun = addDaysD(mon, 6);
  const thu = addDaysD(mon, 3);
  const y = thu.getFullYear();
  const mo = thu.getMonth();
  const last = new Date(y, mo + 1, 0).getDate();
  let total = 0;
  for (let day = 1; day <= last; day++) if (new Date(y, mo, day).getDay() === 4) total++;
  return { n: Math.ceil(thu.getDate() / 7), total, month: mo, year: y, ym: `${y}-${p2(mo + 1)}`, mon, sun, today: d, weekday: wd };
}

export function rango(w: { mon: Date; sun: Date }) {
  const a = w.mon;
  const b = w.sun;
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} al ${b.getDate()} de ${MESES[b.getMonth()]}`
    : `${a.getDate()} de ${MESES[a.getMonth()]} al ${b.getDate()} de ${MESES[b.getMonth()]}`;
}

export const todayLabel = (d: Date) => `${DIAS_JS[d.getDay()]} ${d.getDate()}`;

/** Nombre automático de una sesión: "Martes 22 dic · Semana 4". */
export function sessionName(ym: string, week: number, day: number) {
  const dd = dateOf(ym, week, day);
  return `${DAYS7[day]}${dd ? ` ${dShortDay(dd)}` : ''} · Semana ${week}`;
}

/**
 * Cambia la fecha de una sesión y la mueve al mes, semana y día que le corresponden.
 * El nombre se actualiza solo si era el automático. Con una fecha vacía o a medio
 * escribir (año incompleto) la sesión se queda donde está.
 */
export function moveSession(p: PlanDoc, date: string, sched?: ClubSchedule): PlanDoc {
  const m = /^(2\d{3})-(\d{2})-(\d{2})$/.exec(date);
  if (!m || p.tpl) return { ...p, date };
  const w = weekInfo(new Date(+m[1], +m[2] - 1, +m[3]));
  const year = w.ym.slice(0, 4);
  const moved = {
    ...p,
    date,
    month: w.ym,
    week: w.n,
    day: w.weekday,
    year,
    season: p.season === p.year ? year : p.season,
    name: p.name === sessionName(p.month, p.week, p.day) ? sessionName(w.ym, w.n, w.weekday) : p.name,
  };
  return followsSchedule(p, sched) ? atSlot(moved, sched) : moved;
}

/** Fecha de un día (0 = lunes) de la semana n de un mes. */
export function dateOf(ym: string, week: number, day: number): Date | null {
  const w = monthWeeks(ym)[week - 1];
  return w ? addDaysD(w.mon, day) : null;
}

export function dShort(ms: number) {
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.getDate()} ${MES3[d.getMonth()]}`;
}

// ---------------- Filas de las tablas ----------------

export type SecClass = 'sec-tec' | 'sec-tac' | 'sec-fis' | 'sec-gru' | 'sec-com' | 'sec-kin';

export interface Section {
  t: string;
  c: SecClass;
  /** 'tec' y 'tac' son grupos de filas que se agregan a elección. */
  g?: 'tec' | 'tac';
  r: [string, string][];
}

export const MONTHLY: Section[] = [
  {
    t: 'Objetivos técnicos',
    c: 'sec-tec',
    g: 'tec',
    r: [
      ['saque', 'Saque'],
      ['recepcion', 'Recepción'],
      ['arm_arm', 'Armado (armadores)'],
      ['arm_todos', 'Armado (todos)'],
      ['ataque', 'Ataque'],
      ['defensa', 'Defensa'],
      ['bloqueo', 'Bloqueo'],
    ],
  },
  {
    t: 'Táctica grupal',
    c: 'sec-tac',
    g: 'tac',
    r: [
      ['g_defensa', 'Defensa'],
      ['g_bloqueo', 'Bloqueo'],
      ['g_recepcion', 'Recepción'],
      ['g_armado', 'Armado - ataque'],
      ['g_volumen', 'Volumen'],
    ],
  },
  {
    t: 'Preparación física y kinesiología',
    c: 'sec-fis',
    r: [
      ['fisica', 'Prep. física'],
      ['kine', 'Kinesiología (prevención)'],
    ],
  },
  { t: 'Grupales', c: 'sec-gru', r: [['grupales', 'Charlas y actividades de equipo']] },
  { t: 'Competencia', c: 'sec-com', r: [['competencia', 'Partidos, amistosos, torneos']] },
];

export const WEEKLY: Section[] = [
  { ...MONTHLY[0] },
  {
    t: 'Táctica grupal',
    c: 'sec-tac',
    g: 'tac',
    r: [
      ['g_saque', 'Saque'],
      ['g_defensa', 'Defensa'],
      ['g_bloqueo', 'Bloqueo'],
      ['g_recepcion', 'Recepción'],
      ['g_armado', 'Armado - ataque'],
    ],
  },
  {
    t: 'Preparación física',
    c: 'sec-fis',
    r: [
      ['fisica', 'Prep. física'],
      ['kine', 'Kinesiología (20 min)'],
    ],
  },
  { t: 'Volumen', c: 'sec-fis', r: [['volumen', 'Horas del día']] },
  { t: 'Grupales', c: 'sec-gru', r: [['grupales', 'Charlas y actividades de equipo']] },
  { t: 'Competencia', c: 'sec-com', r: [['competencia', 'Partidos, amistosos']] },
];

export const S_TOP: [string, string][] = [
  ['tec1', 'Técnica extra (al inicio)'],
  ['act', 'Activación (entrada en calor)'],
  ['actb', 'Activación con balón o trabajo técnico'],
  ['sin1', 'Sintético 1'],
  ['sin2', 'Sintético 2'],
  ['sin3', 'Sintético 3'],
  ['sin4', 'Sintético 4'],
];
export const S_GLOBAL: [string, string][] = [
  ['alta', 'Alta intensidad'],
  ['sinp', 'Sin puntos'],
  ['conp', 'Con saque y con puntos'],
  ['blo', 'Bloqueo'],
];
export const S_EXTRA: [string, string][] = [
  ['tec2', 'Técnica extra (al final)'],
  ['gym', 'GYM'],
];
export const KINE: [string, string, number][] = [
  ['kmov', 'Movilidad (5 min)', 5],
  ['kfor', 'Fortalecimiento (10 min)', 10],
  ['kest', 'Estiramiento (5 min)', 5],
];
/** Filas que cuentan como tiempo de cancha. */
export const CANCHA = ['tec1', 'act', 'actb', 'sin1', 'sin2', 'sin3', 'sin4', 'alta', 'sinp', 'conp', 'blo', ...MINI_ROWS.map((r) => r[0])];

export const KX: Record<string, { t: string; hint: string; ex: string[] }> = {
  kmov: {
    t: 'Movilidad articular',
    hint: '45 s de ejecución y 15 s de transición por ejercicio.',
    ex: ['Movilidad de tobillo', 'Rotaciones de cadera 90/90', 'Gato-camello', 'Rotación torácica', 'Circunducción de hombros'],
  },
  kfor: {
    t: 'Fortalecimiento y estabilidad',
    hint: 'Circuito: 40 s de trabajo y 20 s de pausa. Primero la calidad técnica.',
    ex: [
      'Equilibrio unipodal multidireccional',
      'Elevación de talones',
      'Sentadilla excéntrica',
      'Peso muerto unipodal sin carga',
      'Puente de glúteos',
      'Abducción lateral de cadera',
      'Dead bug',
      'Plancha lateral',
      'Flexiones escapulares',
      'Elevaciones Y-T-W',
    ],
  },
  kest: {
    t: 'Estiramiento muscular',
    hint: '30 s por lado, sin rebotes ni dolor.',
    ex: [
      'Estiramiento de gemelos',
      'Estiramiento de cuádriceps',
      'Estiramiento de isquiotibiales',
      'Estiramiento de flexores de cadera',
      'Estiramiento posterior de hombro',
    ],
  },
};

export const ALL_SESSION_ROWS: [string, string][] = [...S_TOP, ...S_GLOBAL, ...S_EXTRA, ...MINI_ROWS, ...KINE.map((k) => [k[0], k[1]] as [string, string])];

/** Un bloque puede llevar varios ejercicios: el primero usa el id del bloque ("sin1") y los siguientes "sin1~2", "sin1~3"… */
export const blockOf = (id: string) => id.split('~')[0];
export const rowLabel = (id: string) => {
  const [block, n] = id.split('~');
  const label = ALL_SESSION_ROWS.find((r) => r[0] === block)?.[1] ?? block;
  return n ? `${label} · ejercicio ${n}` : label;
};

export interface SessionSection {
  k: 'a' | 'b' | 'c';
  t: string;
  c: SecClass;
  rows: [string, string][];
  add: string;
}

const SESSION: SessionSection[] = [
  { k: 'a', t: 'Técnica, activación y sintéticos', c: 'sec-tec', rows: S_TOP, add: 'ejercicio o bloque' },
  { k: 'b', t: 'Global 6 vs 6', c: 'sec-tac', rows: S_GLOBAL, add: 'bloque de juego' },
  { k: 'c', t: 'Técnica extra y GYM (al final)', c: 'sec-fis', rows: S_EXTRA, add: 'técnica extra o GYM' },
];
const SESSION_MINI: SessionSection[] = [
  { k: 'a', t: 'Activación y técnica', c: 'sec-tec', rows: MINI_TOP, add: 'juego o técnica' },
  { k: 'b', t: 'Juegos reducidos', c: 'sec-tac', rows: MINI_GAMES, add: 'juego reducido' },
  { k: 'c', t: 'Cierre', c: 'sec-fis', rows: MINI_END, add: 'cierre' },
];

/**
 * Bloques de la sesión según la categoría. Si la sesión trae bloques de la otra hoja
 * con contenido (creada antes o duplicada desde otra categoría), se siguen mostrando.
 */
export function sessionSections(category: string, inUse: (id: string) => boolean): SessionSection[] {
  const [own, other] = isMini(category) ? [SESSION_MINI, SESSION] : [SESSION, SESSION_MINI];
  return own.map((s, i) => ({ ...s, rows: [...s.rows, ...other[i].rows.filter((r) => inUse(r[0]))] }));
}

type Blocks = Pick<PlanDoc, 'cells' | 'rows' | 'draw'>;

/** Ejercicios de un bloque, en orden: los agregados y los que tienen texto, minutos o dibujo. */
export function blockRows(p: Blocks, block: string): string[] {
  const nums = new Set<number>();
  const add = (id: string) => {
    const [b, n] = id.split('~');
    if (b === block) nums.add(n ? Number(n) || 1 : 1);
  };
  Object.values(p.rows).forEach((l) => l.forEach(add));
  Object.entries(p.cells).forEach(([k, v]) => v.trim() && add(k.split('|')[0]));
  Object.entries(p.draw).forEach(([k, d]) => d.shapes.length && add(k));
  return [...nums].sort((a, b) => a - b).map((n) => (n === 1 ? block : `${block}~${n}`));
}

/** Bloques de la sesión con sus ejercicios, para la hoja, el PDF y la vista de cancha. */
export function sessionBlocks(p: Blocks & Pick<PlanDoc, 'category'>): (SessionSection & { items: [string, string][] })[] {
  return sessionSections(p.category, (id) => blockRows(p, id).length > 0).map((s) => ({
    ...s,
    items: s.rows.flatMap((r) => blockRows(p, r[0]).map((id) => [id, rowLabel(id)] as [string, string])),
  }));
}

/** Agrega un ejercicio más al bloque. Devuelve su id para poder llenarlo. */
export function addBlockRow(p: PlanDoc, block: string): { doc: PlanDoc; id: string } {
  const last = blockRows(p, block).at(-1);
  const id = last ? `${block}~${(Number(last.split('~')[1]) || 1) + 1}` : block;
  const g = `s_${[...SESSION, ...SESSION_MINI].find((s) => s.rows.some((r) => r[0] === block))?.k ?? 'a'}`;
  return { id, doc: { ...p, rows: { ...p.rows, [g]: [...(p.rows[g] ?? []).filter((x) => x !== id), id] } } };
}

/** Quita un ejercicio con su texto, minutos y dibujo; los que siguen en el bloque suben un lugar. */
export function removeBlockRow(p: PlanDoc, id: string): PlanDoc {
  const block = blockOf(id);
  const to = new Map(
    blockRows(p, block)
      .filter((x) => x !== id)
      .map((x, i) => [x, i ? `${block}~${i + 1}` : block]),
  );
  const move = (x: string) => (blockOf(x) === block ? to.get(x) : x);
  const cells: PlanDoc['cells'] = {};
  for (const [k, v] of Object.entries(p.cells)) {
    const [row, part] = k.split('|');
    const next = part === undefined ? row : move(row);
    if (next) cells[part === undefined ? k : `${next}|${part}`] = v;
  }
  const draw: PlanDoc['draw'] = {};
  for (const [k, d] of Object.entries(p.draw)) {
    const next = move(k);
    if (next) draw[next] = d;
  }
  const rows = Object.fromEntries(Object.entries(p.rows).map(([g, l]) => [g, l.map(move).filter((x): x is string => Boolean(x))]));
  return { ...p, cells, draw, rows };
}

/** Filas de la mensual o semanal según la categoría (las que ya tienen texto no se ocultan). */
export function planSections(list: Section[], category: string, inUse: (id: string) => boolean): Section[] {
  if (!isMini(category)) return list;
  return list.map((s) => ({ ...s, r: s.r.filter((r) => !MINI_SKIP.includes(r[0]) || inUse(r[0])) }));
}

/** Objetivos sugeridos para la categoría, por grupos (título vacío = sin título). */
export function objectivesFor(category: string, group: 'tec' | 'tac'): [string, string[]][] {
  if (isMini(category)) return [['', group === 'tec' ? MINI_OBJ_TEC : MINI_OBJ_TAC]];
  return stageObjectives(category, group) ?? [['', group === 'tec' ? OBJ_TEC : OBJ_TAC]];
}

export const OBJ_TEC = [
  'Saque',
  'Recepción',
  'Armado',
  'Ataque',
  'Bloqueo',
  'Defensa',
  'Contraataque y transición',
  'Fundamentos generales',
  'Coordinación y movimiento específico',
];
export const OBJ_TAC = [
  'Rotaciones y posiciones',
  'Sistema de recepción',
  'Sistema ofensivo',
  'Sistema defensivo',
  'Bloqueo–defensa',
  'Juego en transición',
  'Toma de decisiones',
  'Táctica individual',
  'Táctica colectiva',
  'Situaciones de juego 6 vs 6',
];
export const ANN: [string, string][] = [
  ['obj', 'Objetivo del mes'],
  ['tec', 'Objetivos técnicos'],
  ['tac', 'Objetivos tácticos'],
  ['fis', 'Preparación física'],
  ['kine', 'Kinesiología'],
  ['comp', 'Competencias e hitos'],
];

// ---------------- Estados de revisión ----------------

export const STATUS_LABEL: Record<PlanStatus, string> = {
  borrador: 'Borrador',
  enviada: 'Enviada',
  en_revision: 'En revisión',
  requiere_modificaciones: 'Requiere cambios',
  aprobada: 'Aprobada',
  ejecutada: 'Ejecutada',
};

// ---------------- Documentos ----------------

export const emptyObj = (): Objectives => ({ tec: [], tac: [], text: '' });
export const emptyEval = (): SessionEval => ({ done: false, cum: '', pos: '', mej: '', ok: '', mod: '', next: '' });

/** Estados en los que la planificación no se edita (hay que volver a borrador). */
export const LOCKED: PlanStatus[] = ['enviada', 'en_revision', 'aprobada', 'ejecutada'];

export function kindLabel(p: Pick<PlanDoc, 'kind' | 'day'>) {
  if (p.kind === 'year') return 'Anual';
  if (p.kind === 'month') return 'Mensual';
  if (p.kind === 'week') return 'Semanal';
  if (p.kind === 'match') return 'Plan de juego';
  return `Sesión${p.day >= 0 && DAYS7[p.day] ? ` · ${DAYS7[p.day]}` : ''}`;
}

export function blankDoc(kind: DocKind, category: string): PlanDoc {
  return {
    id: uid(),
    updatedAt: Date.now(),
    kind,
    category,
    name: '',
    coach: '',
    season: '',
    year: '',
    month: '',
    week: 0,
    day: -1,
    date: '',
    tStart: '',
    tEnd: '',
    cells: {},
    rows: {},
    draw: {},
    obj: emptyObj(),
    status: 'borrador',
    trash: 0,
  };
}

/**
 * La app trabaja con la mensual y las sesiones. Las anuales y semanales hechas antes
 * se conservan en los datos y en las copias de seguridad, pero no se muestran.
 */
export const inUse = (p: Pick<PlanDoc, 'kind'>) => p.kind === 'month' || p.kind === 'session';

const live = (docs: PlanDoc[]) => docs.filter((p) => !p.trash && !p.tpl);

export function findSlot(docs: PlanDoc[], kind: DocKind, cat: string, ym: string, w = 0, d = -1): PlanDoc | null {
  const l = live(docs).filter(
    (p) => p.kind === kind && p.category === cat && p.month === ym && (!w || p.week === w) && (d < 0 || p.day === d),
  );
  l.sort((a, b) => b.updatedAt - a.updatedAt);
  return l[0] ?? null;
}

export function findYear(docs: PlanDoc[], cat: string, y: string): PlanDoc | null {
  const l = live(docs).filter((p) => p.kind === 'year' && p.category === cat && p.year === y);
  l.sort((a, b) => b.updatedAt - a.updatedAt);
  return l[0] ?? null;
}

/** Objetivos de la mensual, para la sesión. */
export function parentObj(docs: PlanDoc[], p: PlanDoc): (Objectives & { from: string }) | null {
  const pr = p.kind === 'session' || p.kind === 'week' ? findSlot(docs, 'month', p.category, p.month) : null;
  if (!pr) return null;
  return { tec: [...pr.obj.tec], tac: [...pr.obj.tac], text: pr.obj.text, from: 'la planificación mensual' };
}

/** Crea una planificación nueva en su lugar de la jerarquía, heredando datos del nivel superior. */
export function newDoc(docs: PlanDoc[], kind: DocKind, cat: string, ym: string, w = 0, d = -1, coach = '', sched?: ClubSchedule): PlanDoc {
  const top = findSlot(docs, 'month', cat, ym);
  const p = blankDoc(kind, cat);
  p.month = ym;
  p.week = w;
  p.day = d;
  // La sesión es de quien la crea, aunque la mensual sea de otro entrenador
  p.coach = coach || top?.coach || '';
  p.season = top?.season || ym.slice(0, 4);
  p.year = ym.slice(0, 4);
  if (kind === 'month') p.name = `${monthLabel(ym)} · ${cat}`;
  else if (kind === 'week') p.name = `Semana ${w} · ${monthLabel(ym)}`;
  else if (kind === 'session') {
    const dd = dateOf(ym, w, d);
    p.name = sessionName(ym, w, d);
    if (dd) p.date = isoDate(dd);
    if (slotOn(sched, cat, p.date) === undefined) {
      // Sin horario del club para esa fecha: la hora de otra sesión de la categoría
      const ses = live(docs).find((x) => x.kind === 'session' && x.category === cat && x.tStart);
      p.tStart = ses?.tStart || '';
      p.tEnd = ses?.tEnd || '';
    } else Object.assign(p, atSlot(p, sched));
  }
  const o = parentObj(docs, p);
  if (o) p.obj = { tec: o.tec, tac: o.tac, text: o.text };
  return p;
}

export function newYearDoc(cat: string, y: string, coach = ''): PlanDoc {
  const p = blankDoc('year', cat);
  p.year = y;
  p.season = y;
  p.coach = coach;
  p.name = `Plan anual ${y} · ${cat}`;
  p.annualObj = Array.from({ length: 12 }, () => ({ tec: [], tac: [] }));
  return p;
}

export function hasContent(p: PlanDoc) {
  return (
    Object.values(p.cells).some((v) => String(v).trim()) ||
    Object.values(p.draw).some((d) => d.shapes.length) ||
    p.obj.tec.length + p.obj.tac.length > 0 ||
    Boolean(p.obj.text.trim())
  );
}

/**
 * Día en que se repite una sesión: el mismo día de la semana siguiente.
 * Si esa fecha ya pasó, el próximo que venga.
 */
export function repeatDate(p: Pick<PlanDoc, 'date' | 'month' | 'week' | 'day'>, today: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.date);
  const mon = monthWeeks(p.month)[p.week - 1]?.mon;
  const from = m ? new Date(+m[1], +m[2] - 1, +m[3]) : mon && p.day >= 0 ? addDaysD(mon, p.day) : null;
  if (!from) return '';
  let d = addDaysD(from, 7);
  while (isoDate(d) < today) d = addDaysD(d, 7);
  return isoDate(d);
}

/** La sesión que viene: desde hoy, con algo escrito y que todavía no se evalúa. */
export function nextSession(docs: PlanDoc[], today: string): PlanDoc | undefined {
  return docs
    .filter((p) => p.kind === 'session' && !p.trash && !p.tpl && p.date >= today && !p.eval?.done && hasContent(p))
    .sort((a, b) => a.date.localeCompare(b.date) || a.tStart.localeCompare(b.tStart))[0];
}

// ---------------- Minutos de la sesión ----------------

export function hmMin(t: string) {
  const m = /^(\d{2}):(\d{2})$/.exec(t || '');
  return m ? +m[1] * 60 + +m[2] : null;
}
export function availMin(p: Pick<PlanDoc, 'tStart' | 'tEnd'>) {
  const a = hmMin(p.tStart);
  const b = hmMin(p.tEnd);
  return a !== null && b !== null && b > a ? b - a : 0;
}

/** Minutos de cada bloque, sumando todos sus ejercicios. */
export function blockMins(cells: Record<string, string>) {
  const sum: Record<string, number> = {};
  for (const [k, v] of Object.entries(cells)) {
    if (!k.endsWith('|m')) continue;
    const block = blockOf(k.slice(0, -2));
    sum[block] = (sum[block] ?? 0) + (parseInt(v, 10) || 0);
  }
  return (block: string) => sum[block] ?? 0;
}

export function dayMins(cells: Record<string, string>) {
  const n = blockMins(cells);
  let cancha = 0;
  CANCHA.forEach((k) => (cancha += n(k)));
  cancha += n('tec2');
  let kine = 0;
  KINE.forEach((k) => (kine += n(k[0])));
  const fisica = n('gym');
  return { cancha, fisica, kine, total: cancha + fisica + kine, court: cancha - n('tec2') };
}

export function fmtMin(min: number) {
  if (!min) return '–';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

export const blankEvent = (date: string, category: string): ClubEvent => ({
  id: '',
  title: '',
  type: 'entrenamiento',
  category,
  date,
  endDate: '',
  time: '',
  timeEnd: '',
  place: '',
  notes: '',
  updatedAt: 0,
});

// ---------------- Evaluación ----------------

export const EV_CUM: [SessionEval['cum'], string][] = [
  ['0', 'No se cumplió'],
  ['1', 'Parcial'],
  ['2', 'Casi todo'],
  ['3', 'Total'],
];

// ---------------- Biblioteca ----------------

export const LIB_FUND = [
  'Activación',
  'Saque',
  'Recepción',
  'Armado',
  'Ataque',
  'Bloqueo',
  'Defensa',
  'Cobertura',
  'Transición',
  'Sistemas de juego',
  'Ejercicios analíticos',
  'Ejercicios sintéticos',
  'Ejercicios globales',
  'Juegos reducidos',
  'Preparación física',
  'Kinesiología',
];
export const LIB_LVL = ['Básico', 'Intermedio', 'Avanzado'];
export const LIB_INT = ['Baja', 'Media', 'Alta'];

/** Fundamento sugerido al guardar un bloque de la sesión en la biblioteca. */
export const FUND_GUESS: Record<string, string> = {
  tec1: 'Ejercicios analíticos',
  act: 'Activación',
  actb: 'Activación',
  sin1: 'Ejercicios sintéticos',
  sin2: 'Ejercicios sintéticos',
  sin3: 'Ejercicios sintéticos',
  sin4: 'Ejercicios sintéticos',
  alta: 'Ejercicios globales',
  sinp: 'Ejercicios globales',
  conp: 'Ejercicios globales',
  blo: 'Bloqueo',
  tec2: 'Ejercicios analíticos',
  gym: 'Preparación física',
  mact: 'Activación',
  mbal: 'Activación',
  mtec: 'Ejercicios analíticos',
  m11: 'Juegos reducidos',
  m22: 'Juegos reducidos',
  m33: 'Juegos reducidos',
  m44: 'Juegos reducidos',
  mfin: 'Juegos reducidos',
};

/** Marca de los ejercicios que no son para Minivóley. */
export const FROM_U12 = 'Desde U12';
/** Ejercicios base que también sirven en Minivóley. */
const ALSO_MINI = ['Activación con balón en parejas', 'Juego de activación con desplazamientos'];

/** ¿El ejercicio está recomendado para la categoría? (sin categorías = todas) */
export function fitsCategory(cats: string, category: string) {
  if (!cats.trim() || !category || /todas/i.test(cats)) return true;
  const group = (c: string) => (isMini(c) ? 'mini' : c.trim().split(/\s+/)[0].toLowerCase());
  return cats.split(',').some((c) => (c.trim() === FROM_U12 ? !isMini(category) : group(c) === group(category)));
}

export function blankExercise(author = ''): Exercise {
  return {
    id: uid(),
    updatedAt: Date.now(),
    name: '',
    fundamento: '',
    objective: '',
    desc: '',
    cats: '',
    level: '',
    players: '',
    materials: '',
    volume: '',
    intensity: '',
    variants: '',
    progressions: '',
    cues: '',
    author,
    link: '',
  };
}

type B = [string, string, string, string, string, string, string, number, string, string, string];
const BASE_ROWS: B[] = [
  ['Activación', 'Activación con balón en parejas', 'Subir la temperatura corporal y activar el contacto con el balón', 'Parejas frente a frente con un balón: toque de dedos, antebrazos y desplazamientos laterales entre contactos.', 'Básico', 'Parejas', '1 balón por pareja', 8, '3 series de 1 min', 'Baja', 'Contacto alto y estable; pies activos.'],
  ['Activación', 'Juego de activación con desplazamientos', 'Activar la movilidad y la coordinación de forma lúdica', 'Persecución por zonas de la cancha con cambios de dirección y frenos controlados.', 'Básico', 'Todo el grupo', 'Conos', 8, '4 rondas de 1 min', 'Media', 'Frenar con control, rodillas flexionadas.'],
  ['Saque', 'Saque flotante a zonas', 'Mejorar la precisión del saque flotante', 'Cada jugador saca desde detrás de la línea de fondo apuntando a zonas marcadas con conos; se registran aciertos.', 'Intermedio', '6 a 12', 'Balones, conos', 12, '20 saques por jugador', 'Media', 'Lanzamiento estable; golpe firme con la palma abierta.'],
  ['Saque', 'Saque con objetivo y puntaje', 'Sacar con presión competitiva', 'Equipos se turnan sacando; puntos por zona 1, 5 y 6 y por ace.', 'Avanzado', '8 a 12', 'Balones, conos', 10, '3 rondas de 10 saques', 'Media', 'Respirar y rutina fija antes de sacar.'],
  ['Recepción', 'Recepción en W', 'Mejorar la recepción de saque flotante', 'Cinco receptores en W (tres adelante y dos atrás) reciben saques desde el otro lado y dirigen el balón a la zona del armador, que espera en la red.', 'Intermedio', '7 a 12', 'Balones, cesto', 12, '15 recepciones por jugador', 'Media', 'Plataforma estable, pies antes que brazos, mirar el balón hasta el contacto.'],
  ['Recepción', 'Recepción y pase en parejas', 'Controlar la dirección del balón en la recepción', 'Un jugador lanza o saca, el otro recibe y pasa a un blanco marcado.', 'Básico', 'Parejas', 'Balones', 10, '3 series de 12 repeticiones', 'Baja', 'Brazos extendidos y rígidos; llevar el balón con el cuerpo.'],
  ['Armado', 'Armado a zona 4 y 2', 'Precisión y altura del pase del armador', 'El armador recibe de un pasador y arma alternando zona 4 y zona 2 sobre un objetivo.', 'Intermedio', '3 a 5', 'Balones', 12, '3 series de 10 armados', 'Media', 'Manos arriba antes de recibir; cuerpo orientado a donde envía.'],
  ['Armado', 'Armado con desplazamiento', 'Armar con balones imperfectos', 'El entrenador lanza el balón a distintos puntos y el armador debe llegar y armar a un objetivo.', 'Avanzado', 'Armadores', 'Balones', 12, '3 series de 8', 'Alta', 'Pies primero, luego manos; buscar siempre la mejor altura.'],
  ['Ataque', 'Ataque de punta con pase fijo', 'Coordinar la carrera y el golpe de ataque', 'Armador pasa a zona 4; el atacante ejecuta con tres pasos de carrera hacia zonas marcadas.', 'Intermedio', '4 a 8', 'Balones, conos', 12, '10 ataques por jugador', 'Alta', 'Carrera de 3 pasos, brazos hacia atrás y golpe alto.'],
  ['Ataque', 'Ataque desde zaga', 'Ejecutar ataque con salto desde detrás de la línea de 3 metros', 'Atacantes de zaga reciben pase del armador y atacan sobre la línea.', 'Avanzado', '6 a 10', 'Balones', 12, '8 ataques por jugador', 'Alta', 'Salir antes de la línea de 3 m, cuidar la caída.'],
  ['Bloqueo', 'Bloqueo con desplazamiento lateral', 'Mejorar los desplazamientos y el timing de bloqueo', 'Los bloqueadores se desplazan a lo largo de la red y saltan al bloque frente a un atacante en cada zona.', 'Intermedio', '6', 'Balones', 12, '3 series de 6 bloqueos', 'Media', 'Manos penetrando sobre la red, cerrar el bloque.'],
  ['Bloqueo', 'Bloqueo doble con lectura', 'Coordinar el bloqueo en pareja', 'Central y punta forman bloque doble leyendo la pasada del armador.', 'Avanzado', '6 a 8', 'Balones', 12, '10 bloqueos por pareja', 'Alta', 'Comunicar y sellar la red entre ambos.'],
  ['Defensa', 'Defensa de campo en 6', 'Mejorar la lectura y la posición defensiva', 'El entrenador ataca desde una tarima a cada zona; los defensas ubican, defienden y levantan.', 'Intermedio', '6', 'Balones, tarima', 12, '15 balones por zona', 'Media', 'Posición baja, peso adelante, leer al atacante.'],
  ['Defensa', 'Defensa con rolido', 'Defender balones lejanos con técnica segura', 'Lanzamientos largos y laterales para defender con caída y rolido.', 'Avanzado', 'Parejas', 'Balones', 10, '3 series de 8', 'Alta', 'Caída controlada y levantarse rápido.'],
  ['Cobertura', 'Cobertura de ataque', 'Aprender a cubrir al atacante', 'Tres jugadores se ubican en semicírculo detrás del atacante; el bloque rebota y cubren.', 'Intermedio', '6 a 8', 'Balones', 12, '10 secuencias', 'Media', 'Distancia correcta, mirar el bloque, balón controlado.'],
  ['Cobertura', 'Cobertura y contraataque', 'Convertir la cobertura en punto', 'Tras la cobertura se arma y se ataca de inmediato.', 'Avanzado', '6 a 10', 'Balones', 12, '8 secuencias', 'Alta', 'Comunicar y rearmar el ataque.'],
  ['Transición', 'Transición defensa-ataque', 'Pasar rápido de defender a atacar', 'Defensa de un ataque, levantada y contraataque con carrera de 3 pasos.', 'Intermedio', '6 a 8', 'Balones', 15, '3 series de 6', 'Alta', 'Levantar alto y ordenar la carrera de ataque.'],
  ['Transición', 'Transición bloqueo-ataque', 'Reorganizar tras el bloqueo', 'Después del bloqueo los jugadores se abren y atacan el balón levantado.', 'Avanzado', '6 a 8', 'Balones', 15, '3 series de 6', 'Alta', 'Abrirse a tiempo y mirar la red.'],
  ['Sistemas de juego', 'Rotaciones y posiciones', 'Dominar las rotaciones y las posiciones iniciales', 'Sin balón y luego con saque: rotar y verificar posiciones iniciales y superposiciones.', 'Básico', '6', 'Pizarra o conos', 12, '6 rotaciones completas', 'Baja', 'Revisar la posición de cada jugador antes de sacar.'],
  ['Sistemas de juego', 'Sistema de recepción de 3 y 4 jugadores', 'Ajustar el sistema de recepción', 'Se practica la recepción con 4 jugadores en semicírculo y con 3 en línea, con el armador penetrando desde atrás.', 'Avanzado', '6 a 8', 'Balones', 15, '3 series de 8', 'Media', 'Cada jugador cubre su sector y comunica.'],
  ['Ejercicios analíticos', 'Pase y toque repetido', 'Perfeccionar el gesto técnico base', 'Series de repeticiones del gesto elegido, con corrección individual del entrenador.', 'Básico', 'Parejas', 'Balones', 10, '4 series de 15', 'Baja', 'Gesto limpio antes de velocidad.'],
  ['Ejercicios analíticos', 'Circuito técnico por estaciones', 'Trabajar varios fundamentos con alto número de repeticiones', 'Cuatro estaciones (saque, recepción, armado, ataque) que rotan cada 3 minutos.', 'Intermedio', '8 a 16', 'Balones, conos', 16, '4 rondas de 3 min', 'Media', 'Concentración en cada estación.'],
  ['Ejercicios sintéticos', '3 contra 3 con restricciones', 'Combinar recepción, armado y ataque en espacio reducido', 'Se juega 3 vs 3 con regla: tres toques obligatorios y ataque desde zona 4.', 'Intermedio', '6', 'Balones, red', 15, '5 partidos a 15', 'Media', 'Respetar los tres toques y orientar el ataque.'],
  ['Ejercicios sintéticos', 'Recepción, armado y ataque', 'Encadenar los tres toques de la jugada', 'Saque, recepción, armado y ataque con repetición y rotación.', 'Intermedio', '6 a 8', 'Balones', 15, '4 series de 8', 'Media', 'Calidad en cada toque de la cadena.'],
  ['Ejercicios globales', 'Juego 6 vs 6 con puntos', 'Aplicar todo en situación real', 'Partido a puntos con saque y rotación; se anota cada rally.', 'Intermedio', '12', 'Balones, red', 20, '3 sets a 15', 'Alta', 'Aplicar lo trabajado; comunicar.'],
  ['Ejercicios globales', 'Juego con ventaja', 'Aprender a reaccionar bajo presión', 'Un equipo parte con 3 puntos de ventaja y el otro debe remontar.', 'Avanzado', '12', 'Balones, red', 20, '4 sets cortos', 'Alta', 'Mantener la calma y las rutinas.'],
  ['Preparación física', 'Circuito de saltos y aterrizajes', 'Desarrollar potencia con técnica segura', 'Saltos al cajón, saltos laterales y aterrizajes controlados.', 'Intermedio', 'Grupo', 'Conos, cajones bajos', 15, '3 vueltas', 'Alta', 'Aterrizar amortiguando con rodillas alineadas.'],
  ['Preparación física', 'Carrera de velocidad y agilidad', 'Mejorar la aceleración y el cambio de dirección', 'Carreras cortas, escalera de coordinación y cambios de dirección entre conos.', 'Básico', 'Grupo', 'Conos, escalera', 12, '6 repeticiones', 'Media', 'Pasos cortos y rápidos; frenar bajo control.'],
  ['Kinesiología', 'Protocolo preventivo de 20 minutos', 'Reducir factores de riesgo de lesión', 'Movilidad 5 min, fortalecimiento y estabilidad 10 min y estiramiento 5 min, según el protocolo del club.', 'Básico', 'Grupo', 'Sin materiales', 20, '1 circuito', 'Baja', 'Calidad antes que cantidad; sin dolor.'],
  ['Kinesiología', 'Estabilidad de tobillo y rodilla', 'Prevenir lesiones de tobillo y rodilla', 'Equilibrio unipodal, elevación de talones y sentadilla excéntrica.', 'Intermedio', 'Grupo', 'Sin materiales', 10, '3 series de 40 s', 'Media', 'Rodilla alineada con la punta del pie.'],
  ['Kinesiología', 'Hombro y core para el ataque', 'Cuidar hombro y zona media', 'Retracción escapular, Y-T-W y plancha lateral.', 'Intermedio', 'Grupo', 'Sin materiales', 10, '3 series de 40 s', 'Media', 'Control escapular y respiración.'],
];

/** Ejercicios base del club (vienen con la app). */
const BASE_MAIN: Exercise[] = BASE_ROWS.map((b, i) => ({
  ...blankExercise('Biblioteca Murano'),
  id: `base-${i + 1}`,
  updatedAt: 0,
  base: true,
  fundamento: b[0],
  name: b[1],
  objective: b[2],
  desc: b[3],
  level: b[4],
  players: b[5],
  materials: b[6],
  minutes: b[7],
  volume: b[8],
  intensity: b[9],
  cues: b[10],
  ...BASE_EXTRAS[b[1]],
  cats: ALSO_MINI.includes(b[1]) ? '' : FROM_U12,
}));
const BASE_MINI: Exercise[] = MINI_LIB.map((x, i) => ({
  ...blankExercise('Biblioteca Murano'),
  level: 'Básico',
  cats: 'Minivoley',
  ...x,
  id: `base-mini-${i + 1}`,
  updatedAt: 0,
  base: true,
}));
const BASE_PLUS: Exercise[] = LIB_FUND.flatMap((f, k) =>
  BASE_MORE[f].map(({ mini, ...x }, i) => ({
    ...blankExercise('Biblioteca Murano'),
    ...x,
    fundamento: f,
    id: `base-mas-${k + 1}-${i + 1}`,
    updatedAt: 0,
    base: true,
    cats: mini ? '' : FROM_U12,
  })),
);
export const LIB_BASE: Exercise[] = [...BASE_MAIN, ...BASE_MINI, ...BASE_PLUS];

// ---------------- Wellness ----------------

export interface SvQuestion {
  id: string;
  kind: WellnessKind;
  /** Pregunta, tal como la lee quien responde. */
  text: string;
  /** Nombre corto para alertas, planillas y gráficos. */
  short: string;
  /** Alternativas. Se guarda la posición (1 = la primera): no cambiar el orden ni quitar opciones. */
  opts?: string[];
  /** Cuánta atención pide cada alternativa: 0 nada, 1 atención, 2 alta. */
  warn?: (0 | 1 | 2)[];
  /** Escala de 1 a 5, en las preguntas sin alternativas. */
  scale?: string;
  /** En la escala, un valor alto es malo (fatiga, estrés, dolor). */
  highIsBad?: boolean;
  /** Respuesta escrita, opcional. */
  free?: boolean;
}

export const SV_Q: SvQuestion[] = [
  // Formulario de wellness del club (Google Forms). Los textos van tal cual, también donde faltan tildes.
  {
    id: 'horas',
    kind: 'club',
    text: '¿Cuánto dormiste anoche?',
    short: 'Horas de sueño',
    opts: ['Menos de 5 Horas', 'Entre 5 y 6 Horas', 'Entre 6 y 7 Horas', 'Entre 7 y 8 horas', 'Mas de 8 horas'],
    warn: [2, 1, 0, 0, 0],
  },
  {
    id: 'calidad',
    kind: 'club',
    text: '¿Cómo fue la calidad de sueño?',
    short: 'Calidad de sueño',
    opts: ['Muy mala', 'Mala', 'Regular', 'Buena', 'Excelente'],
    warn: [2, 1, 0, 0, 0],
  },
  {
    id: 'cansancio',
    kind: 'club',
    text: '¿Qué nivel de fatiga o cansancio físico sientes hoy?',
    short: 'Fatiga',
    opts: ['Mucho cansancio', 'Cansancio moderado', 'Poco cansancio', 'Nada de cansancio'],
    warn: [2, 0, 0, 0],
  },
  {
    id: 'dolor',
    kind: 'club',
    text: '¿Qué nivel de dolor muscular sientes hoy?',
    short: 'Dolor muscular',
    opts: ['Sin dolor muscular', 'Dolor leve', 'Dolor moderado', 'Dolor intenso'],
    warn: [0, 0, 1, 2],
  },
  {
    id: 'estres',
    kind: 'club',
    text: '¿Cómo está tu nivel de estrés hoy?\n(Considera la universidad, las pruebas, las preocupaciones personales y otras situaciones.)',
    short: 'Estrés',
    opts: ['Mucho estres', 'Estres moderado', 'Poco estres', 'Nada de estres'],
    warn: [2, 0, 0, 0],
  },
  {
    id: 'animo',
    kind: 'club',
    text: '¿Cómo está tu estado de ánimo hoy?',
    short: 'Ánimo',
    opts: ['Muy desanimado', 'Desanimado', 'Normal', 'Animado', 'Muy animado'],
    warn: [2, 1, 0, 0, 0],
  },
  {
    id: 'molestia',
    kind: 'club',
    text: '¿Tienes alguna molestia física o lesión que pueda afectar tu entrenamiento?',
    short: 'Molestia o lesión',
    opts: ['No, Ninguna', 'Si, Molestia leve', 'Si, Molestia Moderada', 'Si, Molestia significativa'],
    warn: [0, 1, 2, 2],
  },
  { id: 'zona', kind: 'club', text: 'Si tienes alguna molestia, ¿en qué parte del cuerpo?', short: 'Parte del cuerpo', free: true },
  {
    id: 'preparado',
    kind: 'club',
    text: '¿Qué tan preparado te sientes para entrenar hoy?',
    short: 'Preparación',
    opts: ['Nada preparado', 'Poco preparado', 'Medianamente preparado', 'Bien preparado', 'Excelente preparado'],
    warn: [2, 1, 0, 0, 0],
  },
  // Preguntas anteriores (escala de 1 a 5): solo para ver las encuestas que ya se enviaron con ellas.
  { id: 'sue', kind: 'wellness', text: '¿Cómo dormiste?', short: 'Sueño', scale: '1 muy mal · 5 muy bien' },
  { id: 'fat', kind: 'wellness', text: '¿Cuánta fatiga sientes?', short: 'Fatiga', scale: '1 nada · 5 mucha', highIsBad: true },
  { id: 'est', kind: 'wellness', text: '¿Cuánto estrés sientes?', short: 'Estrés', scale: '1 nada · 5 mucho', highIsBad: true },
  { id: 'dol', kind: 'wellness', text: '¿Cuánto dolor muscular tienes?', short: 'Dolor muscular', scale: '1 nada · 5 mucho', highIsBad: true },
  { id: 'rec', kind: 'wellness', text: '¿Cómo sientes tu recuperación?', short: 'Recuperación', scale: '1 mala · 5 muy buena' },
  { id: 'gan', kind: 'wellness', text: '¿Qué ganas tienes de entrenar?', short: 'Ganas de entrenar', scale: '1 pocas · 5 muchas' },
  { id: 'tec', kind: 'auto', text: '¿Cómo ves tu técnica?', short: 'Técnica', scale: '1 baja · 5 muy buena' },
  { id: 'tac', kind: 'auto', text: '¿Cómo ves tu táctica (lectura de juego)?', short: 'Táctica', scale: '1 baja · 5 muy buena' },
  { id: 'fis', kind: 'auto', text: '¿Cómo ves tu estado físico?', short: 'Físico', scale: '1 bajo · 5 muy bueno' },
  { id: 'ses', kind: 'opinion', text: '¿Cómo te fue en el entrenamiento?', short: 'Entrenamiento', scale: '1 mal · 5 muy bien' },
];
/** Última pregunta del formulario del club. La respuesta se guarda en `comment`. */
export const SV_COMMENT = '¿Hay algo que quieras comunicarle a tu entrenador antes de comenzar?';
export const SV_KIND: Record<WellnessKind, string> = {
  club: 'Wellness del club',
  wellness: 'Bienestar',
  auto: 'Autoevaluación',
  opinion: 'Opinión del entrenamiento',
};
/** Tipos de pregunta que se pueden elegir al crear un link. */
export const SV_NEW: WellnessKind[] = ['club', 'auto', 'opinion'];
/** El wellness es de un día: al terminar su fecha se cierra, salvo que se reabra a propósito. */
export const svDaily = (s: { kinds: WellnessKind[]; date: string }) => Boolean(s.date) && s.kinds.every((k) => k === 'club' || k === 'wellness');
export const svIsOpen = (s: { kinds: WellnessKind[]; date: string; open: boolean; late?: boolean }, today: string) => s.open && (Boolean(s.late) || !svDaily(s) || s.date >= today);

export const svQuestions = (kinds: WellnessKind[]) => SV_Q.filter((q) => kinds.includes(q.kind));

/** Lo que respondió, en palabras (o el número, en las preguntas de escala). */
export function svAnswer(q: SvQuestion, value: unknown): string {
  if (q.free) return typeof value === 'string' ? value : '';
  const v = Number(value);
  if (!v) return '';
  return q.opts ? (q.opts[v - 1] ?? '') : String(v);
}

/** Cuánta atención pide una respuesta: 0 nada, 1 atención, 2 alta. */
export function svLevel(q: SvQuestion, value: unknown): 0 | 1 | 2 {
  const v = Number(value);
  if (q.free || !v) return 0;
  if (q.opts) return q.warn?.[v - 1] ?? 0;
  const bad = q.highIsBad ? v : 6 - v;
  return bad >= 5 ? 2 : bad >= 4 ? 1 : 0;
}

export function svAvg(list: WellnessResponse[], k: string): number | null {
  let s = 0;
  let n = 0;
  for (const r of list) {
    const v = Number(r.answers?.[k]);
    if (v >= 1 && v <= 5) {
      s += v;
      n++;
    }
  }
  return n ? Math.round((s / n) * 10) / 10 : null;
}

/** Respuestas que piden atención, con el motivo. Con una respuesta alta o tres motivos, la alerta es roja. */
export function svAlerts(list: WellnessResponse[]) {
  const out: { name: string; playerId: string; w: string[]; level: 'red' | 'amber' }[] = [];
  const zona = SV_Q.find((q) => q.id === 'zona')!;
  for (const r of list) {
    const a = r.answers || {};
    const w: string[] = [];
    let red = false;
    for (const q of svQuestions(['club', 'wellness'])) {
      const level = svLevel(q, a[q.id]);
      if (!level) continue;
      if (level === 2) red = true;
      const where = q.id === 'molestia' ? svAnswer(zona, a.zona) : '';
      w.push(q.opts ? `${q.short}: ${svAnswer(q, a[q.id])}${where ? ` (${where})` : ''}` : `${q.short.toLowerCase()} ${a[q.id]}`);
    }
    if (w.length) out.push({ name: r.name, playerId: r.playerId, w, level: red || w.length >= 3 ? 'red' : 'amber' });
  }
  return out;
}

export function svSummary(s: Pick<Survey, 'kinds'>, list: WellnessResponse[]) {
  if (!list.length) return '';
  const t: string[] = [];
  const av = (k: string) => svAvg(list, k);
  if (s.kinds.includes('club')) {
    const count = (k: string, ...opts: number[]) => list.filter((r) => opts.includes(Number(r.answers?.[k]))).length;
    t.push(`De ${list.length} respuesta${list.length > 1 ? 's' : ''}:`);
    t.push(`${count('horas', 1, 2)} con menos de 6 horas de sueño,`);
    t.push(`${count('cansancio', 1)} con mucho cansancio,`);
    t.push(`${count('dolor', 3, 4)} con dolor muscular moderado o intenso`);
    t.push(`y ${count('molestia', 2, 3, 4)} con alguna molestia o lesión.`);
  }
  if (s.kinds.includes('wellness')) {
    const f = av('fat');
    const so = av('sue');
    const re = av('rec');
    if (f !== null) t.push(`Fatiga promedio del grupo: ${f} de 5${f >= 3.5 ? ' (alta)' : f <= 2 ? ' (baja)' : ' (moderada)'}.`);
    if (so !== null) t.push(`Sueño promedio: ${so} de 5${so <= 2.5 ? ' (bajo)' : ''}.`);
    if (re !== null) t.push(`Recuperación promedio: ${re} de 5${re <= 2.5 ? ' (baja)' : ''}.`);
  }
  if (s.kinds.includes('auto')) {
    const nm: Record<string, string> = { tec: 'técnica', tac: 'táctica', fis: 'físico' };
    const ar = ['tec', 'tac', 'fis'].map((k) => [k, av(k)] as const).filter((x): x is readonly [string, number] => x[1] !== null);
    if (ar.length) {
      const sorted = [...ar].sort((a, b) => a[1] - b[1]);
      t.push(`Se ven más bajos en ${nm[sorted[0][0]]} (${sorted[0][1]}) y más altos en ${nm[sorted[sorted.length - 1][0]]} (${sorted[sorted.length - 1][1]}).`);
    }
  }
  if (s.kinds.includes('opinion')) {
    const o = av('ses');
    if (o !== null) t.push(`Valoración del entrenamiento: ${o} de 5.`);
  }
  const al = svAlerts(list);
  t.push(
    al.length
      ? `${al.length} de ${list.length} respuestas piden atención. Es una guía para conversar con cada jugadora, no un diagnóstico.`
      : 'Ninguna respuesta tiene valores que pidan atención.',
  );
  return t.join(' ');
}
