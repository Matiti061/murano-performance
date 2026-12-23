// Carga de los datos de la app anterior de Murano (la que guardaba en Supabase).
// Lee los archivos que exporta Supabase (CSV o JSON), reconoce de qué tabla es cada fila
// y convierte planificaciones, ejercicios y eventos al formato actual.
// No escribe nada: eso lo decide quien carga, después de ver el resumen.

import { parseBackup } from './backup';
import { blankDoc, hasContent, inUse, monthLabel } from './club';
import { addWeekToMonth, convertLegacy, convertOldRow, convertShapes, hasOldContent, hasWeekly, isLegacyPlan } from './legacy';
import type { ClubEvent, Exercise, ID, PlanComment, PlanDoc, PlanStatus } from './types';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const s = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

type Table = 'plans' | 'exercises' | 'events' | 'status' | 'comments';
export type OldRows = Record<Table, Map<string, Obj>>;

export interface OldFile {
  name: string;
  /** Filas reconocidas por tabla. */
  found: Record<Table, number>;
  /** Filas de tablas que la app no usa. */
  other: number;
  /** Filas con el contenido cortado o ilegible. */
  bad: number;
}

const LABEL: Record<Table, [string, string]> = {
  plans: ['planificación', 'planificaciones'],
  exercises: ['ejercicio', 'ejercicios'],
  events: ['evento', 'eventos'],
  status: ['estado de revisión', 'estados de revisión'],
  comments: ['observación', 'observaciones'],
};
export const tableLabel = (t: Table, n: number) => `${n} ${LABEL[t][n === 1 ? 0 : 1]}`;

export const emptyRows = (): OldRows => ({ plans: new Map(), exercises: new Map(), events: new Map(), status: new Map(), comments: new Map() });

// ---------------- Lectura de los archivos ----------------

/** CSV con comillas dobles, comas o punto y coma, y saltos de línea dentro de las celdas. */
function parseCsv(text: string): Obj[] {
  const head = text.slice(0, text.search(/[\r\n]|$/));
  const sep = head.split(';').length > head.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let i = 0;
  while (i < text.length) {
    let cell = '';
    if (text[i] === '"') {
      i++;
      for (;;) {
        const q = text.indexOf('"', i);
        if (q < 0) {
          cell += text.slice(i);
          i = text.length;
          break;
        }
        cell += text.slice(i, q);
        i = q + 1;
        if (text[i] !== '"') break;
        cell += '"';
        i++;
      }
    } else {
      const from = i;
      while (i < text.length && text[i] !== sep && text[i] !== '\n' && text[i] !== '\r') i++;
      cell = text.slice(from, i);
    }
    row.push(cell);
    if (text[i] === sep) {
      i++;
      if (i < text.length) continue;
      row.push('');
    }
    if (text[i] === '\r') i++;
    if (text[i] === '\n') i++;
    else if (i < text.length && text[i - 1] !== '\r') {
      // Texto suelto después de una comilla de cierre: se descarta hasta el próximo separador
      while (i < text.length && text[i] !== '\n') i++;
      i++;
    }
    rows.push(row);
    row = [];
  }
  const keys = (rows.shift() ?? []).map((k) => k.trim());
  return rows.filter((r) => r.length > 1 || r[0]?.trim()).map((r) => Object.fromEntries(keys.map((k, j) => [k, r[j] ?? ''])));
}

function json(v: unknown): unknown {
  if (typeof v !== 'string') return v;
  try {
    return JSON.parse(v);
  } catch {
    return undefined;
  }
}

/** Agrega las filas de un archivo a `rows` y cuenta qué traía. */
export function readOldFile(name: string, text: string, rows: OldRows): OldFile {
  const out: OldFile = { name, found: { plans: 0, exercises: 0, events: 0, status: 0, comments: 0 }, other: 0, bad: 0 };
  const add = (t: Table, id: string, row: Obj) => {
    if (t === 'comments' ? !id : !/^[A-Za-z0-9_-]{1,60}$/.test(id)) return void out.bad++;
    rows[t].set(id, row);
    out.found[t]++;
  };

  const take = (r: unknown): void => {
    if (!isObj(r)) return void out.bad++;
    const whole: boolean = isLegacyPlan(r);
    // Todo el respaldo en una sola celda (la consulta de docs/traer-datos-de-supabase.md)
    if ('respaldo' in r) {
      const all = json(r.respaldo);
      return isObj(all) ? tables(all) : void out.bad++;
    }
    if ('data' in r) {
      const data = json(r.data);
      if (isLegacyPlan(data)) add('plans', s(r.id) || s(data.id), { ...r, data });
      else if (isObj(data) && s(data.name) && 'fundamento' in data) add('exercises', s(r.id), { ...r, data });
      else out.bad++;
    } else if (whole) add('plans', s(r.id), { data: r });
    else if ('start_date' in r && 'title' in r) add('events', s(r.id), r);
    else if ('plan_id' in r && 'body' in r) add('comments', s(r.id) || `${s(r.plan_id)}|${s(r.created_at)}`, r);
    else if ('plan_id' in r && 'status' in r) add('status', s(r.plan_id), r);
    else out.other++;
  };
  const tables = (o: Obj) => {
    for (const list of Object.values(o)) if (Array.isArray(list)) list.forEach(take);
  };

  const clean = text.replace(/^\uFEFF/, '');
  if (/^\s*[[{]/.test(clean)) {
    const v = json(clean);
    if (Array.isArray(v)) v.forEach(take);
    else if (isObj(v) && ('respaldo' in v || isLegacyPlan(v))) take(v);
    else if (isObj(v)) tables(v);
    else out.bad++;
  } else parseCsv(clean).forEach(take);
  return out;
}

// ---------------- Qué trae ----------------

const plainName = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** La categoría del club que corresponde a un nombre antiguo, aunque cambien tildes o mayúsculas. */
export const sameCategory = (old: string, categories: string[]) => categories.find((c) => plainName(c) === plainName(old)) ?? '';

const isTrash = (row: Obj) => Number((row.data as Obj).trash) > 0;

/** Categorías y entrenadores que aparecen en los datos, con la cantidad de registros de cada uno. */
export function scanOld(rows: OldRows): { categories: [string, number][]; owners: [string, number][] } {
  const categories = new Map<string, number>();
  const owners = new Map<string, number>();
  const plus = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const r of rows.plans.values()) {
    if (isTrash(r) || !hasOldContent(r.data as Obj)) continue;
    plus(categories, s((r.data as Obj).category).trim());
    plus(owners, s(r.owner_email).trim().toLowerCase());
  }
  // Un evento sin categoría es de todo el club: no hay nada que elegir
  for (const r of rows.events.values()) if (s(r.category).trim()) plus(categories, s(r.category).trim());
  const byCount = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
  return { categories: byCount(categories), owners: byCount(owners) };
}

export interface OldPlan {
  docs: PlanDoc[];
  exercises: Exercise[];
  events: ClubEvent[];
  /** Cuántas de `docs` quedan como plantilla porque no tenían fecha. */
  undated: number;
  /** Semanales que se sumaron a su mensual, en la columna de su semana. */
  weeks: number;
  /** Lo que no se carga, con su motivo. */
  skipped: { why: string; n: number }[];
  /** Planificaciones que se cargan y tenían fotos adjuntas (las fotos no vienen). */
  photos: number;
}

const STATUS: PlanStatus[] = ['borrador', 'enviada', 'en_revision', 'requiere_modificaciones', 'aprobada', 'ejecutada'];
const asStatus = (v: string) => STATUS.find((x) => x === v);
const MAX_DOC = 900_000; // Firestore acepta hasta 1 MB por documento

function convertComment(r: Obj): PlanComment {
  const body = s(r.body).slice(0, 2000);
  const kind = s(r.kind);
  const m = kind === 'estado' ? /^(\w+)(?::\s*(.*))?$/s.exec(body) : null;
  const status = m ? asStatus(m[1]) : kind === 'cambios' ? 'requiere_modificaciones' : kind === 'aprobacion' ? 'aprobada' : undefined;
  const who = s(r.author_email).split('@')[0] || 'Entrenador';
  return {
    id: s(r.id) || s(r.created_at),
    at: Date.parse(s(r.created_at)) || 0,
    by: `${who}${s(r.author_role) === 'supervisor' ? ' · Supervisor' : ''}`,
    text: m && status ? (m[2] ?? '') : body,
    status,
  };
}

/**
 * Arma lo que se va a cargar.
 * @param catOf categoría del club para cada nombre antiguo ('' = no cargar)
 * @param ownerOf uid del entrenador actual para cada correo antiguo ('' = sin asignar)
 * @param existing ids que ya están en el club: no se vuelven a cargar, para no pisar cambios
 */
export function planOldImport(
  rows: OldRows,
  catOf: (old: string) => string,
  ownerOf: (email: string) => string,
  existing: Record<'docs' | 'exercises' | 'events', Set<ID>>,
): OldPlan {
  const skipped = new Map<string, number>();
  const skip = (why: string, n = 1) => skipped.set(why, (skipped.get(why) ?? 0) + n);

  const comments = new Map<string, PlanComment[]>();
  for (const r of rows.comments.values()) {
    const id = s(r.plan_id);
    comments.set(id, [...(comments.get(id) ?? []), convertComment(r)]);
  }

  const raw: PlanDoc[] = [];
  const weekly: { week: PlanDoc; owner?: string }[] = [];
  let photos = 0;
  for (const [id, r] of rows.plans) {
    const data = r.data as Obj;
    if (isTrash(r)) {
      skip('En la papelera');
      continue;
    }
    if (!hasOldContent(data)) {
      skip('Vacías');
      continue;
    }
    const kind = s(data.kind);
    if (kind === 'year' || (kind === 'week' && data.tpl === true)) {
      skip(kind === 'year' ? 'Anuales, un nivel que la app ya no usa' : 'Plantillas semanales, un nivel que la app ya no usa');
      continue;
    }
    const category = catOf(s(data.category).trim());
    if (!category) {
      skip('Sin una categoría elegida');
      continue;
    }
    const updated = Number(data.updated) || Date.parse(s(r.updated_at)) || Date.now();
    if (kind === 'week') {
      const week = { ...convertLegacy(data, category), updatedAt: updated };
      if (!Object.keys(week.cells).length) skip('Vacías');
      else if (!week.month || !week.week) skip('Semanales sin mes');
      else weekly.push({ week, owner: ownerOf(s(r.owner_email).trim().toLowerCase()) || undefined });
      continue;
    }
    const all = convertOldRow(data, id, category, updated);
    const docs = all.filter((p) => inUse(p) && hasContent(p));
    if (!docs.length) skip('Vacías');
    if (!kind && hasWeekly(data)) skip('Tabla semanal de planificaciones antiguas');
    const status = asStatus(s(rows.status.get(id)?.status)) ?? 'borrador';
    const notes = (comments.get(id) ?? []).sort((a, b) => a.at - b.at).slice(-80);
    let fresh = 0;
    for (const p of docs) {
      if (existing.docs.has(p.id)) skip('Planificaciones ya cargadas');
      else if (JSON.stringify(p).length > MAX_DOC) skip('Demasiado grandes por sus dibujos');
      else {
        fresh++;
        raw.push({ ...p, status: p.tpl ? 'borrador' : status, comments: p.tpl ? [] : notes, createdBy: ownerOf(s(r.owner_email).trim().toLowerCase()) || undefined });
      }
    }
    if (fresh && Array.isArray(data.attach) && data.attach.length) photos++;
  }

  // Semanales: van a la mensual del mismo mes y categoría; si no hay, se crea una
  let weeks = 0;
  const monthOfOld = (p: PlanDoc) =>
    [...rows.plans].some(([id, r]) => {
      const d = r.data as Obj;
      return existing.docs.has(id) && s(d.kind) === 'month' && d.tpl !== true && s(d.month) === p.month && catOf(s(d.category).trim()) === p.category;
    });
  for (const { week, owner } of weekly) {
    let i = raw.findIndex((p) => p.kind === 'month' && !p.tpl && p.category === week.category && p.month === week.month);
    if (i < 0) {
      const id = `sem-${week.month}-${plainName(week.category).replace(/[^a-z0-9]+/g, '-')}`;
      if (existing.docs.has(id) || monthOfOld(week)) {
        skip('Semanales de una mensual que ya está cargada');
        continue;
      }
      const p = { ...blankDoc('month', week.category), id, name: `${monthLabel(week.month)} · ${week.category}`, coach: week.coach, season: week.season, year: week.month.slice(0, 4), month: week.month };
      i = raw.push({ ...p, updatedAt: week.updatedAt, comments: [], createdBy: owner }) - 1;
    }
    raw[i] = addWeekToMonth(raw[i], week);
    weeks++;
  }

  const rawEx: (Obj & { id: string })[] = [];
  for (const [id, r] of rows.exercises) {
    if (existing.exercises.has(id)) skip('Ejercicios ya cargados');
    else rawEx.push({ ...(r.data as Obj), id, drawing: convertShapes((r.data as Obj).draw), owner_email: r.owner_email, at: r.updated_at });
  }

  const planIds = new Set([...existing.docs, ...raw.map((p) => p.id)]);
  const rawEv: (Obj & { id: string })[] = [];
  for (const [id, r] of rows.events) {
    const old = s(r.category).trim();
    const category = old ? catOf(old) : '';
    if (existing.events.has(id)) skip('Eventos ya cargados');
    else if (old && !category) skip('Sin una categoría elegida');
    else
      rawEv.push({
        ...r,
        id,
        category,
        date: s(r.start_date).slice(0, 10),
        endDate: s(r.end_date).slice(0, 10),
        time: s(r.start_time).slice(0, 5),
        timeEnd: s(r.end_time).slice(0, 5),
        planId: planIds.has(s(r.plan_id)) ? s(r.plan_id) : undefined,
      });
  }

  // Todo pasa por la misma limpieza que un respaldo importado. Va por partes porque lee hasta 5.000 por colección.
  const PART = 5000;
  const docs: PlanDoc[] = [];
  const exercises: Exercise[] = [];
  const events: ClubEvent[] = [];
  for (let i = 0; i < Math.max(raw.length, rawEx.length, rawEv.length); i += PART) {
    const data = { docs: raw.slice(i, i + PART), exercises: rawEx.slice(i, i + PART), events: rawEv.slice(i, i + PART) };
    const c = parseBackup(JSON.stringify({ app: 'murano-voley', data })).data;
    docs.push(...c.docs);
    exercises.push(...c.exercises);
    events.push(...c.events);
  }
  if (rawEx.length + rawEv.length > exercises.length + events.length) skip('Ejercicios o eventos sin nombre o sin fecha', rawEx.length + rawEv.length - exercises.length - events.length);

  // La limpieza descarta la autoría, las observaciones y la fecha de modificación: se reponen
  const src = new Map(raw.map((p) => [p.id, p]));
  const srcEx = new Map(rawEx.map((x) => [x.id, x]));
  const srcEv = new Map(rawEv.map((x) => [x.id, x]));
  const owner = (o?: Obj) => ownerOf(s(o?.owner_email).trim().toLowerCase()) || undefined;
  return {
    docs: docs.map((p) => {
      const o = src.get(p.id)!;
      return { ...p, comments: o.comments, createdBy: o.createdBy, updatedAt: o.updatedAt };
    }),
    exercises: exercises.map((x) => ({ ...x, ownerUid: owner(srcEx.get(x.id)), updatedAt: Date.parse(s(srcEx.get(x.id)?.at)) || x.updatedAt })),
    events: events.map((e) => ({ ...e, ownerUid: owner(srcEv.get(e.id)) })),
    undated: raw.filter((p) => p.tpl && (rows.plans.get(p.id.replace(/-[ms]\d$/, ''))?.data as Obj | undefined)?.tpl !== true).length,
    weeks,
    skipped: [...skipped].map(([why, n]) => ({ why, n })),
    photos,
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
