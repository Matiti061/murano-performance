// Exportar / importar un club completo como JSON.
// Todo lo importado pasa por funciones de limpieza: nada sin validar llega al almacenamiento.

import type { Backend } from './backend';
import { DEFAULT_CATEGORIES, emptyEval } from './club';
import { cleanGamePlan } from './gameplan';
import { readAll } from './readAll';
import { cleanSchedule } from './schedule';
import {
  COLLECTIONS,
  type Attendance,
  type AttendanceRecord,
  type ClubEvent,
  type ClubSchedule,
  type CollectionMap,
  type CollectionName,
  type DocKind,
  type Drawing,
  type EventType,
  type Exercise,
  type Match,
  type ID,
  type PlanComment,
  type PlanDoc,
  type PlanStatus,
  type Player,
  type Position,
  type SessionEval,
  type Shape,
  type Survey,
  type TeamBackup,
  type WellnessKind,
} from './types';
import { clamp, isValidISO, uid } from '../lib/util';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 2000): string | undefined =>
  typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : undefined;
const s = (v: unknown, max = 2000) => str(v, max) ?? '';
const num = (v: unknown, min: number, max: number): number | undefined => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? clamp(n, min, max) : undefined;
};
const id = (v: unknown): ID => {
  const x = str(v, 64);
  return x && /^[A-Za-z0-9_-]+$/.test(x) ? x : uid();
};
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;
const round = (n: number) => Math.round(n * 100) / 100;
const strList = (v: unknown, max = 30) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length < 80).slice(0, max) : [];

const POSITIONS: Position[] = ['S', 'OH', 'MB', 'OPP', 'L', 'DS', 'NA'];
const STATUSES = ['P', 'L', 'A', 'E', 'I'] as const;
const KINDS: DocKind[] = ['year', 'month', 'week', 'session', 'match'];
const PSTATUS: PlanStatus[] = ['borrador', 'enviada', 'en_revision', 'requiere_modificaciones', 'aprobada', 'ejecutada'];
const EVTYPES: EventType[] = ['entrenamiento', 'campeonato', 'amistoso', 'concentracion', 'evaluacion', 'reunion', 'clinica', 'club'];
const WKINDS: WellnessKind[] = ['club', 'wellness', 'auto', 'opinion'];

function cleanShape(v: unknown): Shape | null {
  if (!isObj(v)) return null;
  const x = num(v.x, -5, 25) ?? 0;
  const y = num(v.y, -5, 25) ?? 0;
  const sid = id(v.id);
  switch (v.t) {
    case 'player': {
      const zone = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 6;
      return {
        t: 'player',
        id: sid,
        x,
        y,
        team: v.team === 'B' ? 'B' : 'A',
        label: str(v.label, 3) ?? '',
        ...(zone(v.z) && zone(v.z0) ? { z: v.z as number, z0: v.z0 as number, ...(v.set === true ? { set: true } : {}) } : {}),
      };
    }
    case 'ball':
      return { t: 'ball', id: sid, x, y };
    case 'cone':
      return { t: 'cone', id: sid, x, y };
    case 'arrow':
      return {
        t: 'arrow',
        id: sid,
        x1: num(v.x1, -5, 25) ?? 0,
        y1: num(v.y1, -5, 25) ?? 0,
        x2: num(v.x2, -5, 25) ?? 0,
        y2: num(v.y2, -5, 25) ?? 0,
        ...(typeof v.qx === 'number' && typeof v.qy === 'number' ? { qx: num(v.qx, -5, 25), qy: num(v.qy, -5, 25) } : {}),
        kind: v.kind === 'ball' ? 'ball' : 'move',
      };
    case 'pen': {
      const pts = Array.isArray(v.pts) ? v.pts.slice(0, 4000).map((p) => round(num(p, -5, 25) ?? 0)) : [];
      if (pts.length < 4 || pts.length % 2) return null;
      return { t: 'pen', id: sid, pts, color: str(v.color, 20)?.match(/^#[0-9a-fA-F]{3,8}$/) ? (v.color as string) : '#ffffff' };
    }
    case 'text':
      return {
        t: 'text',
        id: sid,
        x,
        y,
        text: str(v.text, 60) ?? '',
        color: str(v.color, 20)?.match(/^#[0-9a-fA-F]{3,8}$/) ? (v.color as string) : '#ffffff',
      };
    default:
      return null;
  }
}

export function cleanDrawing(v: unknown): Drawing | undefined {
  if (!isObj(v) || !Array.isArray(v.shapes)) return undefined;
  const shapes = v.shapes.slice(0, 300).map(cleanShape).filter((x): x is Shape => x !== null);
  return { view: v.view === 'half' ? 'half' : 'full', shapes };
}

function cleanCells(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isObj(v)) return out;
  for (const [k, val] of Object.entries(v).slice(0, 2000)) {
    if (k.length > 40) continue;
    const t = str(val, 4000);
    if (t !== undefined && t !== '') out[k] = t;
  }
  return out;
}

function cleanEval(v: unknown): SessionEval | undefined {
  if (!isObj(v)) return undefined;
  const e = emptyEval();
  return {
    ...e,
    done: v.done === true,
    at: num(v.at, 0, 1e14),
    cum: oneOf(v.cum, ['', '0', '1', '2', '3'] as const, ''),
    real: num(v.real, 0, 600),
    present: num(v.present, 0, 100),
    rpe: num(v.rpe, 0, 10),
    pos: s(v.pos),
    mej: s(v.mej),
    ok: s(v.ok),
    mod: s(v.mod),
    next: s(v.next),
  };
}

function cleanComments(v: unknown): PlanComment[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v
    .filter(isObj)
    .slice(-80)
    .map((c) => ({ id: id(c.id), at: num(c.at, 0, 1e14) ?? 0, by: s(c.by, 120), text: s(c.text), status: PSTATUS.find((x) => x === c.status) }));
}

const now = () => Date.now();
const cat = (v: unknown) => s(v, 60);

/** Limpia los datos de un partido de DataVolley. */
export function cleanDv(v: unknown): Match['dv'] | null {
  if (!isObj(v) || !Array.isArray(v.scout)) return null;
  const scout = v.scout.filter((x): x is string => typeof x === 'string').slice(0, 6000).map((x) => x.slice(0, 80));
  if (!scout.length) return null;
  const teams = Array.isArray(v.teams) ? v.teams : [];
  const team = (t: unknown, fb: string) => (isObj(t) ? { name: s(t.name, 80) || fb, coach: s(t.coach, 80), sets: Math.round(num(t.sets, 0, 5) ?? 0) } : { name: fb, coach: '', sets: 0 });
  return {
    date: s(v.date, 20),
    time: s(v.time, 20),
    season: s(v.season, 40),
    league: s(v.league, 80),
    phase: s(v.phase, 80),
    teams: [team(teams[0], 'Local'), team(teams[1], 'Visita')],
    sets: Array.isArray(v.sets)
      ? v.sets.filter(isObj).slice(0, 5).map((x) => ({ partial: strList(x.partial, 3), final: s(x.final, 10), minutes: num(x.minutes, 0, 300) }))
      : [],
    players: Array.isArray(v.players)
      ? v.players
          .filter(isObj)
          .slice(0, 60)
          .map((p) => ({
            side: p.side === 1 ? (1 as const) : (0 as const),
            number: Math.round(num(p.number, 0, 99) ?? 0),
            name: s(p.name, 80),
            role: s(p.role, 4),
            libero: p.libero === true,
            sets: Math.round(num(p.sets, 0, 5) ?? 0),
          }))
      : [],
    scout,
    ...(Array.isArray(v.lineups) ? { lineups: v.lineups.slice(0, 1000).map((x) => (typeof x === 'string' && /^\d{1,2}(,\d{1,2}){5}\/\d{1,2}(,\d{1,2}){5}$/.test(x) ? x : '')) } : {}),
    ...(v.cones === true ? { cones: true } : {}),
  };
}

const cleaners: { [K in CollectionName]: (v: Obj) => CollectionMap[K] | null } = {
  players: (v): Player | null => {
    const name = str(v.name, 80)?.trim();
    if (!name) return null;
    return {
      id: id(v.id),
      category: cat(v.category),
      name,
      number: num(v.number, 0, 99),
      position: oneOf(v.position, POSITIONS, 'NA'),
      active: v.active !== false,
      birthYear: num(v.birthYear, 1900, 2100),
      notes: str(v.notes, 2000),
      updatedAt: now(),
    };
  },
  docs: (v): PlanDoc | null => {
    const kind = oneOf(v.kind, KINDS, 'month');
    if (!KINDS.includes(v.kind as DocKind)) return null;
    const draw: Record<string, Drawing> = {};
    if (isObj(v.draw)) {
      for (const [k, d] of Object.entries(v.draw).slice(0, 40)) {
        const cd = cleanDrawing(d);
        if (cd && k.length < 30) draw[k] = cd;
      }
    }
    const rows: Record<string, string[]> = {};
    if (isObj(v.rows)) for (const k of ['tec', 'tac', 's_a', 's_b', 's_c']) if (Array.isArray(v.rows[k])) rows[k] = strList(v.rows[k]);
    const obj = isObj(v.obj) ? v.obj : {};
    return {
      id: id(v.id),
      kind,
      category: cat(v.category),
      name: s(v.name, 120),
      coach: s(v.coach, 80),
      season: s(v.season, 40),
      year: /^\d{4}$/.test(s(v.year)) ? s(v.year) : '',
      month: /^\d{4}-(0[1-9]|1[0-2])$/.test(s(v.month)) ? s(v.month) : '',
      week: Math.round(num(v.week, 0, 6) ?? 0),
      day: Math.round(num(v.day, -1, 6) ?? -1),
      date: isValidISO(v.date) ? (v.date as string) : '',
      tStart: /^\d{2}:\d{2}$/.test(s(v.tStart)) ? s(v.tStart) : '',
      tEnd: /^\d{2}:\d{2}$/.test(s(v.tEnd)) ? s(v.tEnd) : '',
      ...(s(v.place) ? { place: s(v.place, 60) } : {}),
      cells: cleanCells(v.cells),
      rows,
      draw,
      obj: { tec: strList(obj.tec), tac: strList(obj.tac), text: s(obj.text) },
      annualObj:
        kind === 'year'
          ? Array.from({ length: 12 }, (_, i) => {
              const m = Array.isArray(v.annualObj) && isObj(v.annualObj[i]) ? (v.annualObj[i] as Obj) : {};
              return { tec: strList(m.tec), tac: strList(m.tac) };
            })
          : undefined,
      status: oneOf(v.status, PSTATUS, 'borrador'),
      eval: cleanEval(v.eval),
      trash: num(v.trash, 0, 1e14) ?? 0,
      tpl: v.tpl === true,
      comments: cleanComments(v.comments),
      createdBy: str(v.createdBy, 128) || undefined,
      ...(kind === 'match' ? { gp: cleanGamePlan(v.gp) } : {}),
      updatedAt: now(),
    };
  },
  attendance: (v): Attendance | null => {
    if (typeof v.sessionId !== 'string' || !isValidISO(v.date)) return null;
    const records: Record<ID, AttendanceRecord> = {};
    if (isObj(v.records)) {
      for (const [pid, rec] of Object.entries(v.records)) {
        if (!isObj(rec)) continue;
        if (!STATUSES.includes(rec.status as never)) continue;
        records[id(pid)] = {
          status: rec.status as AttendanceRecord['status'],
          rpe: num(rec.rpe, 1, 10),
          note: str(rec.note, 300),
        };
      }
    }
    const sessionId = id(v.sessionId);
    return { id: sessionId, sessionId, category: cat(v.category), date: v.date as string, minutes: num(v.minutes, 0, 600), records, updatedAt: now() };
  },
  exercises: (v): Exercise | null => {
    const name = str(v.name, 120)?.trim();
    if (!name) return null;
    return {
      id: id(v.id),
      name,
      fundamento: s(v.fundamento, 60),
      objective: s(v.objective),
      desc: s(v.desc, 4000),
      cats: s(v.cats, 300),
      level: s(v.level, 30),
      players: s(v.players, 80),
      materials: s(v.materials, 200),
      minutes: num(v.minutes, 1, 300),
      volume: s(v.volume, 200),
      intensity: s(v.intensity, 30),
      variants: s(v.variants),
      progressions: s(v.progressions),
      cues: s(v.cues),
      author: s(v.author, 120),
      link: /^https?:\/\//i.test(s(v.link)) ? s(v.link, 500) : '',
      drawing: cleanDrawing(v.drawing),
      updatedAt: now(),
    };
  },
  events: (v): ClubEvent | null => {
    const title = str(v.title, 120)?.trim();
    if (!title || !isValidISO(v.date)) return null;
    return {
      id: id(v.id),
      title,
      type: oneOf(v.type, EVTYPES, 'club'),
      category: cat(v.category),
      date: v.date as string,
      endDate: isValidISO(v.endDate) ? (v.endDate as string) : '',
      time: /^\d{2}:\d{2}$/.test(s(v.time)) ? s(v.time) : '',
      timeEnd: /^\d{2}:\d{2}$/.test(s(v.timeEnd)) ? s(v.timeEnd) : '',
      planId: typeof v.planId === 'string' ? id(v.planId) : undefined,
      place: s(v.place, 120),
      notes: s(v.notes),
      updatedAt: now(),
    };
  },
  matches: (v): Match | null => {
    const dv = cleanDv(v.dv);
    if (!dv) return null;
    return {
      id: id(v.id),
      category: cat(v.category),
      file: s(v.file, 120),
      date: isValidISO(v.date) ? (v.date as string) : '',
      ours: oneOf(v.ours, ['', 'home', 'visiting'] as const, ''),
      dv,
      createdAt: num(v.createdAt, 0, 1e14) ?? now(),
      updatedAt: now(),
    };
  },
  surveys: (v): Survey | null => {
    const title = str(v.title, 120)?.trim();
    if (!title) return null;
    const kinds = Array.isArray(v.kinds) ? v.kinds.filter((k): k is WellnessKind => WKINDS.includes(k as WellnessKind)) : [];
    return {
      id: id(v.id),
      category: cat(v.category),
      title,
      date: isValidISO(v.date) ? (v.date as string) : '',
      sessionId: typeof v.sessionId === 'string' ? id(v.sessionId) : undefined,
      kinds: kinds.length ? kinds : ['wellness'],
      open: false,
      createdAt: num(v.createdAt, 0, 1e14) ?? now(),
      updatedAt: now(),
    };
  },
};

export function buildBackup(
  team: { name: string; season?: string; categories: string[]; schedule?: ClubSchedule },
  data: { [K in CollectionName]: CollectionMap[K][] },
): TeamBackup {
  return {
    app: 'murano-voley',
    version: 2,
    exportedAt: Date.now(),
    team: { name: team.name, season: team.season, categories: team.categories, schedule: team.schedule },
    data,
  };
}

export function parseBackup(text: string): TeamBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('backup.invalidJson');
  }
  if (!isObj(raw) || raw.app !== 'murano-voley' || !isObj(raw.data)) throw new Error('backup.notOurs');
  const teamRaw = isObj(raw.team) ? raw.team : {};
  const data = {} as TeamBackup['data'];
  for (const coll of COLLECTIONS) {
    const list = Array.isArray(raw.data[coll]) ? (raw.data[coll] as unknown[]) : [];
    const cleaner = cleaners[coll] as (v: Obj) => CollectionMap[typeof coll] | null;
    (data as Record<string, unknown[]>)[coll] = list
      .slice(0, 5000)
      .filter(isObj)
      .map((v) => cleaner(v))
      .filter(Boolean);
  }
  const categories = strList(teamRaw.categories, 60);
  const schedule = cleanSchedule(teamRaw.schedule);
  return {
    app: 'murano-voley',
    version: 2,
    exportedAt: num(raw.exportedAt, 0, 1e14) ?? Date.now(),
    team: { name: str(teamRaw.name, 100) || 'Club', season: str(teamRaw.season, 40), categories: categories.length ? categories : DEFAULT_CATEGORIES, ...(schedule ? { schedule } : {}) },
    data,
  };
}

/** Parte la lista en envíos chicos: Firestore acepta hasta 10 MB por envío. */
export function chunk<T>(list: T[], maxItems = 100, maxChars = 3_000_000): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  let size = 0;
  for (const x of list) {
    const n = JSON.stringify(x).length;
    if (cur.length && (cur.length >= maxItems || size + n > maxChars)) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(x);
    size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * Agrega al club lo que trae el respaldo y todavía no está. No pisa ni borra nada,
 * así que se puede repetir. Devuelve cuántos elementos se agregaron.
 * @param as quién lo hace: un entrenador solo puede agregar planificaciones propias y en borrador
 */
export async function addToTeam(backend: Backend, teamId: ID, backup: TeamBackup, as: { uid: string; admin: boolean; members: string[]; own?: boolean }): Promise<number> {
  const current = await readAll(backend, teamId, true);
  let n = 0;
  for (const coll of COLLECTIONS) {
    const have = new Set((current[coll] as { id: ID }[]).map((d) => d.id));
    let docs = (backup.data[coll] as CollectionMap[typeof coll][]).filter((d) => !have.has(d.id));
    if (coll === 'docs')
      docs = (docs as PlanDoc[]).map((p) =>
        as.own || !as.admin
          ? { ...p, createdBy: as.uid, status: 'borrador' as const, comments: [] }
          : { ...p, createdBy: p.createdBy && as.members.includes(p.createdBy) ? p.createdBy : undefined },
      ) as typeof docs;
    for (const part of chunk(docs)) {
      await backend.putMany(teamId, coll, part);
      n += part.length;
    }
  }
  return n;
}

/** Crea un club nuevo con el contenido del respaldo (solo sin cuenta). Devuelve el id del club. */
export async function importAsNewTeam(backend: Backend, backup: TeamBackup): Promise<ID> {
  const team = await backend.createTeam({ name: backup.team.name, season: backup.team.season, categories: backup.team.categories });
  if (backup.team.schedule) await backend.updateTeam(team.id, { schedule: backup.team.schedule });
  for (const coll of COLLECTIONS) {
    const docs = backup.data[coll] as CollectionMap[typeof coll][];
    if (docs.length) await backend.putMany(team.id, coll, docs);
  }
  return team.id;
}
