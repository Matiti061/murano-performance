// Plan de juego: rotaciones del rival, sugerencias y limpieza de datos.
// Al rival se lo identifica solo por número de camiseta.

import type { GamePlan, GpAttacker, GpKey, GpMark, GpPoint, GpRotation, GpTarget, GpZone, PlanDoc } from './types';
import { blankDoc } from './club';
import { clamp, deepClone, uid } from '../lib/util';

export const GP_SECTIONS: { k: GpKey; t: string; hint: string }[] = [
  { k: 'identidad', t: 'Identidad', hint: 'Cómo queremos jugar hoy. Ej.: saque agresivo y paciencia en defensa.' },
  { k: 'saque', t: 'Saque', hint: 'Ej.: sin errores en los primeros 8 puntos. Buscar zona 5.' },
  { k: 'sideout', t: 'Recepción y ataque', hint: 'Quién recibe y qué jugadas usamos con buen y mal pase.' },
  { k: 'defensa', t: 'Bloqueo y defensa', hint: 'A quién bloqueamos con dos y dónde se para la defensa.' },
  { k: 'contra', t: 'Contraataque', hint: 'Por dónde atacamos después de defender.' },
  { k: 'rival', t: 'Rival', hint: 'Fortalezas, debilidad y jugador/a clave (solo por número).' },
  { k: 'cambios', t: 'Cambios previstos', hint: 'Quién entra, por quién y en qué momento.' },
  { k: 'punto20', t: 'Desde el punto 20', hint: 'Quién saca, a quién armamos y qué evitamos.' },
];

/** Orden en que se juegan: el armador rival pasa por estas zonas. */
export const ROT_ORDER = [1, 6, 5, 4, 3, 2];

/** Puestos de un 5-1 por zona con el armador en 1. */
const ROLES = ['A', 'P', 'C', 'O', 'P', 'C'] as const;
/** Cuando en zona 2 va el central. */
const ROLES_CP = ['A', 'C', 'P', 'O', 'C', 'P'] as const;
export type Role51 = (typeof ROLES)[number];
export const ROLE_NAME: Record<Role51, string> = { A: 'Armador/a', P: 'Punta', C: 'Central', O: 'Opuesto/a' };

export const SET_ZONES = ['Zona 4', 'Centro', 'Zona 2', 'Zagueros'];
export const ATT_ZONES: { k: GpZone; t: string }[] = [
  { k: '4', t: 'Zona 4' },
  { k: '3', t: 'Centro' },
  { k: '2', t: 'Zona 2' },
  { k: '1', t: 'Zaguero por 1' },
  { k: '6', t: 'Zaguero por 6' },
  { k: '5', t: 'Zaguero por 5' },
];
export const MAX_ATT = 6;
export const MAX_TARGETS = 4;

/** Lugar en `rv` de quien está en `zone` cuando el armador rival está en `setter`. */
export const rvIndex = (zone: number, setter: number) => (zone - setter + 6) % 6;

export interface OnCourt {
  zone: number;
  num: string;
  role: Role51;
  front: boolean;
}
export function rivalOnCourt(gp: GamePlan, setter: number): OnCourt[] {
  return [1, 2, 3, 4, 5, 6].map((zone) => {
    const i = rvIndex(zone, setter);
    return { zone, num: gp.rv[i] ?? '', role: (gp.cp ? ROLES_CP : ROLES)[i], front: zone >= 2 && zone <= 4 };
  });
}
/** Delanteros que atacan (sin contar al armador). */
export const frontAttackers = (gp: GamePlan, setter: number) => rivalOnCourt(gp, setter).filter((p) => p.front && p.role !== 'A');

/** Con espacio fijo, para que el número no quede solo en otra línea. */
export const numLabel = (n: string) => (n ? `N.º\u00a0${n}` : '');

const BLOCK_TIP: Record<number, string> = {
  1: 'Ayudar al centro desde nuestra zona 2',
  6: 'Esperar el armado y leer el pase',
  5: 'Esperar el armado y leer el pase',
  4: 'Cerrar el centro',
  3: 'Doble en su zona 4',
  2: 'Ayudar al centro desde nuestra zona 4',
};

/** Punto de partida para cada rotación. Es una idea: el entrenador la cambia o la borra. */
export function suggestion(gp: GamePlan, setter: number): Pick<GpRotation, 'serve' | 'avoid' | 'block'> {
  const p = frontAttackers(gp, setter).find((x) => x.role === 'P');
  return {
    serve: p ? `${p.num ? `${numLabel(p.num)}, punta` : 'Punta'} en zona ${p.zone}` : '',
    avoid: gp.libero ? `Líbero ${numLabel(gp.libero)}` : 'Líbero',
    block: BLOCK_TIP[setter],
  };
}
export const TIPS = ['serve', 'avoid', 'block'] as const;

export const blankRotation = (): GpRotation => ({ front: '', serve: '', alt: '', avoid: '', block: '', sets: [], note: '' });
export const rotationOf = (gp: GamePlan, setter: number): GpRotation => gp.rot[setter] ?? blankRotation();
export const rotationFilled = (r: GpRotation) => Boolean(r.front || r.serve || r.alt || r.avoid || r.block || r.sets.length || r.note);

/** Completa solo lo que está vacío. */
export function applySuggestions(gp: GamePlan): GamePlan {
  const rot = { ...gp.rot };
  for (const z of ROT_ORDER) {
    const r = { ...rotationOf(gp, z) };
    const s = suggestion(gp, z);
    for (const k of TIPS) if (!r[k].trim()) r[k] = s[k];
    rot[z] = r;
  }
  return { ...gp, rot };
}

/** Cambia números del rival. Las sugerencias que nadie tocó se escriben de nuevo con el número correcto. */
export function setRival(gp: GamePlan, patch: Partial<Pick<GamePlan, 'rv' | 'libero' | 'cp'>>): GamePlan {
  const next = { ...gp, ...patch };
  const rot = { ...gp.rot };
  for (const z of ROT_ORDER) {
    if (!rot[z]) continue;
    const a = suggestion(gp, z);
    const b = suggestion(next, z);
    const r = { ...rot[z] };
    for (const k of TIPS) if (r[k] === a[k]) r[k] = b[k];
    rot[z] = r;
  }
  return { ...next, rot };
}

/** Lugar habitual de la defensa según por dónde ataca el rival (metros, campo propio abajo). */
export function defenseOf(a: GpAttacker): { z1: GpPoint; z5: GpPoint; z6: GpPoint } {
  if (a.def) return a.def;
  if (a.zone === '4') return { z5: { x: 1.6, y: 13.2 }, z6: { x: 4.2, y: 16.6 }, z1: { x: 7.9, y: 13.9 } };
  if (a.zone === '2') return { z5: { x: 1.1, y: 13.9 }, z6: { x: 4.8, y: 16.6 }, z1: { x: 7.4, y: 13.2 } };
  return { z5: { x: 1.8, y: 12.9 }, z6: { x: 4.5, y: 16.2 }, z1: { x: 7.2, y: 12.9 } };
}
/** Desde dónde ataca, visto desde nuestra cancha: su zona 4 queda a la derecha. */
export const attackX = (z: GpZone) => ({ '4': 8.1, '3': 4.5, '2': 0.9, '1': 1.9, '6': 4.5, '5': 7.1 })[z];

export const blankAttacker = (): GpAttacker => ({ id: uid(6), num: '', zone: '4', targets: [], style: '', block: '', defense: '', watch: '' });

export const attackerFilled = (a: GpAttacker) => Boolean(a.num || a.targets.length || a.style || a.block || a.defense || a.watch);

export const blankGamePlan = (): GamePlan => ({
  rival: '',
  place: '',
  event: '',
  text: {},
  six: ['', '', '', '', '', ''],
  auto: true,
  rv: ['', '', '', '', '', ''],
  libero: '',
  rot: {},
  setter: { bad: '', second: '', late: '' },
  att: [],
  ev: { marks: {}, result: '', good: '', train: '' },
});

export const gpOf = (d: PlanDoc): GamePlan => d.gp ?? blankGamePlan();
export const matchName = (rival: string) => `vs ${rival.trim() || 'rival'}`;

export interface MatchInfo {
  rival: string;
  date: string;
  time: string;
  place: string;
  event: string;
  eventId?: string;
}

/** Plan nuevo, en blanco o copiado de otro partido (sin su resultado ni su evaluación). */
export function newMatchPlan(category: string, info: MatchInfo, from?: PlanDoc): PlanDoc {
  const base = from ? deepClone(gpOf(from)) : blankGamePlan();
  const { rival, place, event, eventId } = info;
  const { matchId: _m, eventId: _e, ...rest } = base;
  return {
    ...blankDoc('match', category),
    name: matchName(rival),
    date: info.date,
    month: info.date.slice(0, 7),
    year: info.date.slice(0, 4),
    season: info.date.slice(0, 4),
    tStart: info.time,
    gp: { ...rest, rival: rival.trim(), place: place.trim(), event: event.trim(), ...(eventId ? { eventId } : {}), ev: blankGamePlan().ev },
  };
}

export const MARKS: { k: GpMark; t: string }[] = [
  { k: 'si', t: 'Sí' },
  { k: 'medio', t: 'A medias' },
  { k: 'no', t: 'No' },
];
/** Lo que se planificó y no se cumplió del todo. */
export const toTrain = (gp: GamePlan) => GP_SECTIONS.filter((s) => gp.text[s.k]?.trim() && (gp.ev.marks[s.k] === 'no' || gp.ev.marks[s.k] === 'medio'));

// ---------------- Limpieza de respaldos ----------------

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: unknown, max = 1000) => (typeof v === 'string' ? v.slice(0, max) : '');
const six = (v: unknown, max: number) => Array.from({ length: 6 }, (_, i) => str(Array.isArray(v) ? v[i] : '', max));
const idOr = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : undefined);
const point = (v: unknown): GpPoint | null => {
  const { x, y } = obj(v);
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x: clamp(x, -2, 11), y: clamp(y, 8, 20) } : null;
};

export function cleanGamePlan(v: unknown): GamePlan {
  const g = obj(v);
  const text = obj(g.text);
  const ev = obj(g.ev);
  const marks = obj(ev.marks);
  const setter = obj(g.setter);
  const rot: Record<string, GpRotation> = {};
  for (const z of ROT_ORDER) {
    const r = obj(obj(g.rot)[z]);
    const c: GpRotation = {
      front: str(r.front, 200),
      serve: str(r.serve, 200),
      alt: str(r.alt, 200),
      avoid: str(r.avoid, 200),
      block: str(r.block, 200),
      sets: SET_ZONES.filter((s) => Array.isArray(r.sets) && r.sets.includes(s)),
      note: str(r.note),
    };
    if (rotationFilled(c)) rot[z] = c;
  }
  const out: GamePlan = {
    rival: str(g.rival, 80),
    place: str(g.place, 120),
    event: str(g.event, 120),
    text: {},
    six: six(g.six, 64),
    auto: g.auto !== false,
    rv: six(g.rv, 3),
    ...(g.cp === true ? { cp: true } : {}),
    libero: str(g.libero, 3),
    rot,
    setter: { bad: str(setter.bad, 300), second: str(setter.second, 300), late: str(setter.late, 300) },
    att: (Array.isArray(g.att) ? g.att : []).slice(0, MAX_ATT).map((x): GpAttacker => {
      const a = obj(x);
      const d = obj(a.def);
      const [z1, z5, z6] = [point(d.z1), point(d.z5), point(d.z6)];
      return {
        id: idOr(a.id) ?? uid(6),
        num: str(a.num, 3),
        zone: ATT_ZONES.find((z) => z.k === a.zone)?.k ?? '4',
        targets: (Array.isArray(a.targets) ? a.targets : []).slice(0, MAX_TARGETS).flatMap((t): GpTarget[] => {
          const p = point(t);
          return p ? [{ ...p, k: obj(t).k === 'some' ? 'some' : 'main' }] : [];
        }),
        ...(z1 && z5 && z6 ? { def: { z1, z5, z6 } } : {}),
        style: str(a.style, 300),
        block: str(a.block, 300),
        defense: str(a.defense, 300),
        watch: str(a.watch, 300),
      };
    }),
    ev: { marks: {}, result: str(ev.result, 40), good: str(ev.good), train: str(ev.train) },
  };
  for (const { k } of GP_SECTIONS) {
    if (str(text[k])) out.text[k] = str(text[k]);
    const m = MARKS.find((x) => x.k === marks[k]);
    if (m) out.ev.marks[k] = m.k;
  }
  if (idOr(g.eventId)) out.eventId = idOr(g.eventId);
  if (idOr(g.matchId)) out.matchId = idOr(g.matchId);
  return out;
}
