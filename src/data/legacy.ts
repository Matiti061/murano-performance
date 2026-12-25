// Importa planificaciones exportadas desde la app anterior de Murano Performance
// (la del archivo único) y las convierte al formato actual.

import { blankDoc, dateOf, DAYS7, emptyEval, hasContent, isoDate, MESES, moveSession, sessionName, weekInfo } from './club';
import type { DocKind, Drawing, PlanDoc, SessionEval, Shape } from './types';
import { uid } from '../lib/util';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const s = (v: unknown, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : '');
const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length < 80).slice(0, 30) : []);

/** Columnas de la tabla mensual en la app anterior: semanas 1 a 5 del primer y del segundo mes. */
const MCOL = [0, 1, 2, 3, 8];
const MCOL2 = [4, 5, 6, 7, 9];

// Cancha de la app anterior: horizontal, x 50..750 (18 m) e y 45..395 (9 m).
const toY = (cx: number) => Math.round((18 - ((cx - 50) / 700) * 18) * 100) / 100;
const toX = (cy: number) => Math.round((((cy - 45) / 350) * 9) * 100) / 100;
const COLOR = /^#[0-9a-fA-F]{6}$/;

// Colores de la app anterior que tienen un significado en sus ejercicios
const RED = '#c92a2a';
const BLUE = '#1971c2';
const BALL_PATH = ['#f26a21', RED];
const MOVE_PATH = ['#2f9e44'];

const r2 = (v: number) => Math.round(v * 100) / 100;
/** Los textos se leen con borde blanco, que la cancha solo usa con el color oscuro: se pasan todos menos los claros. */
const isDark = (hex: string) => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0) < 450;

/** Parte un texto en líneas que caben a lo ancho de la cancha. */
function wrapText(text: string, max = 22): string[] {
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const last = lines.length - 1;
    if (last >= 0 && lines[last].length + word.length < max) lines[last] += ` ${word}`;
    else lines.push(word);
  }
  return lines;
}

export function convertShapes(list: unknown): Drawing | undefined {
  if (!Array.isArray(list)) return undefined;
  const shapes: Shape[] = [];
  const texts: { lines: string[]; x: number; y: number; color: string }[] = [];
  let half = false;
  // Dos colores de jugador son dos equipos: el rojo es el rival; el azul también, si no hay rojo
  const colors = new Set(list.filter(isObj).filter((x) => x.t === 'player').map((x) => s(x.c)));
  const rival = colors.size < 2 ? '' : colors.has(RED) ? RED : BLUE;
  for (const raw of list.slice(0, 300)) {
    if (!isObj(raw)) continue;
    const c = COLOR.test(s(raw.c)) ? s(raw.c) : '#0f2137';
    switch (raw.t) {
      case 'court':
        half = Boolean(raw.h);
        break;
      case 'player':
        shapes.push({ t: 'player', id: uid(), x: toX(n(raw.y)), y: toY(n(raw.x)), team: s(raw.c) === rival ? 'B' : 'A', label: `${/^[APCOL]$/.test(s(raw.r)) ? s(raw.r) : ''}${Math.max(1, Math.min(99, n(raw.n) || 1))}` });
        break;
      case 'coach':
        shapes.push({ t: 'player', id: uid(), x: toX(n(raw.y)), y: toY(n(raw.x)), team: 'B', label: 'E' });
        break;
      case 'ball':
        shapes.push({ t: 'ball', id: uid(), x: toX(n(raw.y)), y: toY(n(raw.x)) });
        break;
      case 'cone':
      case 'cart':
        shapes.push({ t: 'cone', id: uid(), x: toX(n(raw.y)), y: toY(n(raw.x)) });
        break;
      case 'arrow': {
        const a = Array.isArray(raw.a) ? raw.a.map(n) : [];
        const q = Array.isArray(raw.q) && raw.q.length === 2 ? raw.q.map(n) : null;
        const kind = BALL_PATH.includes(c) ? 'ball' : MOVE_PATH.includes(c) ? 'move' : raw.d ? 'ball' : 'move';
        if (a.length === 4)
          shapes.push({ t: 'arrow', id: uid(), x1: toX(a[1]), y1: toY(a[0]), x2: toX(a[3]), y2: toY(a[2]), ...(q ? { qx: toX(q[1]), qy: toY(q[0]) } : {}), kind });
        break;
      }
      case 'zone': {
        // Nuestra cancha no tiene zonas: se dibuja el contorno
        const [x1, y1, x2, y2] = [n(raw.x), n(raw.y), n(raw.x) + n(raw.w), n(raw.y) + n(raw.h)];
        const pts = [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]].flatMap(([px, py]) => [toX(py), toY(px)]);
        shapes.push({ t: 'pen', id: uid(), pts, color: c });
        break;
      }
      case 'pen': {
        const pts: number[] = [];
        if (Array.isArray(raw.p))
          for (const q of raw.p.slice(0, 2000)) if (Array.isArray(q)) pts.push(toX(n(q[1])), toY(n(q[0])));
        if (pts.length >= 4) shapes.push({ t: 'pen', id: uid(), pts, color: c });
        break;
      }
      case 'text':
        // Antes el texto partía en ese punto y corría a lo largo de la cancha; ahora va centrado y a lo ancho
        texts.push({ lines: wrapText(s(raw.s, 60)), x: toX(n(raw.y)), y: toY(n(raw.x)), color: isDark(c) ? '#0f2137' : c });
        break;
    }
  }
  // Los títulos quedaban en la esquina del fondo: van debajo de la cancha, sin tapar jugadores
  let below = 18.6;
  // Lo que un texto no debería tapar: jugadores y otros textos [x, y, medio ancho, medio alto]
  const taken = shapes.flatMap((p) => (p.t === 'player' ? [[p.x, p.y, 0.5, 0.5]] : []));
  for (const { lines, x, y, color } of texts) {
    if (!lines.length) continue;
    const w = Math.min(4.5, Math.max(...lines.map((l) => l.length)) * 0.2);
    const cx = r2(Math.min(9.6 - w, Math.max(w - 0.6, x)));
    const title = y > 16.8 && below + (lines.length - 1) * 0.75 < 19.7;
    const h = (lines.length * 0.75) / 2;
    const free = (cy: number) => cy - h > -0.5 && cy + h < 19.8 && taken.every(([px, py, pw, ph]) => Math.abs(px - cx) >= pw + w || Math.abs(py - cy) >= ph + h);
    const cy = title ? below + h - 0.375 : y + ([0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5, 3, -3].find((d) => free(y + d)) ?? 0);
    const top = cy - h + 0.375;
    taken.push([cx, cy, w, h]);
    if (title) below += lines.length * 0.75;
    lines.forEach((text, i) => shapes.push({ t: 'text', id: uid(), x: cx, y: r2(top + i * 0.75), text, color }));
  }
  return shapes.length ? { view: half ? 'half' : 'full', shapes } : undefined;
}

function convertEval(e: unknown): SessionEval | undefined {
  if (!isObj(e)) return undefined;
  const num = (v: unknown) => (s(v).trim() && Number.isFinite(Number(v)) ? Number(v) : undefined);
  const cum = s(e.cum);
  return {
    ...emptyEval(),
    done: e.done === true,
    at: num(e.at),
    cum: ['0', '1', '2', '3'].includes(cum) ? (cum as SessionEval['cum']) : '',
    real: num(e.real),
    present: num(e.present),
    rpe: num(e.rpe),
    pos: s(e.pos),
    mej: s(e.mej),
    ok: s(e.ok),
    mod: s(e.mod),
    next: s(e.next),
  };
}

/** Copia a `p` las celdas y los dibujos de un día (0 = lunes) de la tabla de sesiones. */
function fillDay(p: PlanDoc, session: Obj, d: number) {
  for (const [k, val] of Object.entries(isObj(session.cells) ? session.cells : {})) {
    const m = /^([a-z0-9]+)\|(\d)\|([mt])$/.exec(k);
    if (m && Number(m[2]) === d && s(val).trim()) p.cells[`${m[1]}|${m[3]}`] = s(val);
  }
  for (const [k, list] of Object.entries(isObj(session.draw) ? session.draw : {})) {
    const m = /^([a-z0-9]+)\|(\d)$/.exec(k);
    if (!m || Number(m[2]) !== d) continue;
    const dr = convertShapes(list);
    if (dr) p.draw[m[1]] = dr;
  }
}

/** Copia a `p` las cinco semanas de un mes; `cols` son sus columnas en la tabla antigua. */
function fillMonth(p: PlanDoc, cells: Obj, cols: number[]) {
  for (const [k, val] of Object.entries(cells)) {
    const m = /^(.+)_(\d+)$/.exec(k);
    const j = m ? cols.indexOf(Number(m[2])) : -1;
    if (m && j >= 0 && s(val).trim()) p.cells[`${m[1]}_${j}`] = s(val);
  }
}

/** Días (0 = lunes) que tienen algo escrito o dibujado en la tabla de sesiones. */
function daysWithContent(session: Obj): number[] {
  const days = new Set<number>();
  for (const [k, val] of Object.entries(isObj(session.cells) ? session.cells : {})) {
    const m = /^[a-z0-9]+\|([0-6])\|[mt]$/.exec(k);
    if (m && s(val).trim()) days.add(Number(m[1]));
  }
  for (const [k, list] of Object.entries(isObj(session.draw) ? session.draw : {})) {
    const m = /^[a-z0-9]+\|([0-6])$/.exec(k);
    if (m && convertShapes(list)) days.add(Number(m[1]));
  }
  return [...days].sort((a, b) => a - b);
}

/** ¿El texto es una planificación exportada desde la app anterior? */
export function isLegacyPlan(v: unknown): v is Obj {
  return isObj(v) && isObj(v.monthly) && isObj(v.weekly) && isObj(v.session);
}

/** Convierte una planificación de la app anterior. Usa `category` si la original no tiene. */
export function convertLegacy(v: Obj, category: string): PlanDoc {
  const kindRaw = s(v.kind);
  const kind: DocKind = (['year', 'month', 'week', 'session'] as const).includes(kindRaw as Exclude<DocKind, 'match'>) ? (kindRaw as DocKind) : 'month';
  const p = blankDoc(kind, category);
  p.name = s(v.name, 120) || 'Planificación importada';
  p.coach = s(v.coach, 80);
  p.season = s(v.season, 40);
  p.year = /^\d{4}$/.test(s(v.year)) ? s(v.year) : s(v.month).slice(0, 4);
  p.month = /^\d{4}-(0[1-9]|1[0-2])$/.test(s(v.month)) ? s(v.month) : '';
  p.week = /^[1-6]$/.test(s(v.week)) ? Number(v.week) : 0;
  p.day = /^[0-6]$/.test(s(v.day)) ? Number(v.day) : -1;
  p.date = /^\d{4}-\d{2}-\d{2}$/.test(s(v.date)) ? s(v.date) : '';
  p.tStart = /^\d{2}:\d{2}$/.test(s(v.tStart)) ? s(v.tStart) : '';
  p.tEnd = /^\d{2}:\d{2}$/.test(s(v.tEnd)) ? s(v.tEnd) : '';
  const obj = isObj(v.obj) ? v.obj : {};
  p.obj = { tec: strList(obj.tec), tac: strList(obj.tac), text: s(obj.text, 2000) };
  const rows = isObj(v.rows) ? v.rows : {};
  const monthly = isObj(v.monthly) ? v.monthly : {};
  const weekly = isObj(v.weekly) ? v.weekly : {};
  const session = isObj(v.session) ? v.session : {};
  const mc = isObj(monthly.cells) ? monthly.cells : {};
  const wc = isObj(weekly.cells) ? weekly.cells : {};

  if (kind === 'month') {
    fillMonth(p, mc, MCOL);
    p.rows = { tec: strList(rows.m_tec), tac: strList(rows.m_tac) };
  } else if (kind === 'week') {
    for (const [k, val] of Object.entries(wc)) if (/^.+_[0-6]$/.test(k) && s(val).trim()) p.cells[k] = s(val);
    p.rows = { tec: strList(rows.w_tec), tac: strList(rows.w_tac) };
  } else if (kind === 'session') {
    fillDay(p, session, p.day >= 0 ? p.day : (daysWithContent(session)[0] ?? 0));
    p.rows = { s_a: strList(rows.s_a), s_b: strList(rows.s_b), s_c: strList(rows.s_c) };
    p.eval = convertEval(v.eval);
  } else {
    const annual = isObj(v.annual) ? v.annual : {};
    const ac = isObj(annual.cells) ? annual.cells : {};
    for (const [k, val] of Object.entries(ac)) if (s(val).trim()) p.cells[k] = s(val);
    const ao = Array.isArray(annual.obj) ? annual.obj : [];
    p.annualObj = Array.from({ length: 12 }, (_, i) => {
      const m = isObj(ao[i]) ? (ao[i] as Obj) : {};
      return { tec: strList(m.tec), tac: strList(m.tac) };
    });
  }
  return p;
}

const plain = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Mes (0-11) escrito a mano, por ejemplo «Diciembre» o «Set 2025»; -1 si no se reconoce. */
function monthOf(text: string): number {
  const t = plain(text);
  const i = MESES.findIndex((m) => t.includes(plain(m).slice(0, 3)));
  return i < 0 && t.includes('set') ? 8 : i;
}

/** Mes escrito a mano → YYYY-MM. Si no dice el año, usa el más cercano a la última modificación. */
function guessMonth(text: string, near: number): string {
  const mo = monthOf(text);
  if (mo < 0) return '';
  const said = /20\d\d/.exec(text);
  const y0 = new Date(near).getFullYear();
  const y = said ? Number(said[0]) : [y0 - 1, y0, y0 + 1].sort((a, b) => Math.abs(+new Date(a, mo, 15) - near) - Math.abs(+new Date(b, mo, 15) - near))[0];
  return `${y}-${String(mo + 1).padStart(2, '0')}`;
}

/**
 * Fecha de un día de la semana antigua, donde el mes y el número se escribían a mano.
 * Solo se acepta si ese número cae de verdad en ese día de la semana; si no, queda sin fecha.
 */
function guessDate(monthText: string, dayText: string, weekday: number, near: number): string {
  const num = Number(/^\s*(\d{1,2})/.exec(dayText)?.[1]);
  const mo = monthOf(monthText);
  if (!num || num > 31 || mo < 0) return '';
  const said = /20\d\d/.exec(monthText);
  const y0 = said ? Number(said[0]) : new Date(near).getFullYear();
  const found: { d: Date; off: number }[] = [];
  for (const y of said ? [y0] : [y0 - 1, y0, y0 + 1])
    for (const off of [0, 1, -1]) {
      // La semana puede empezar en un mes y terminar en el otro
      const d = new Date(y, mo + off, num);
      if (d.getDate() === num && (d.getDay() + 6) % 7 === weekday) found.push({ d, off: Math.abs(off) });
    }
  found.sort((a, b) => a.off - b.off || Math.abs(+a.d - near) - Math.abs(+b.d - near));
  return found[0] && Math.abs(+found[0].d - near) < 366 * 864e5 ? isoDate(found[0].d) : '';
}

/**
 * Convierte una planificación guardada en la base de datos de la app anterior.
 * Las más antiguas traían dos meses, una semana y siete sesiones en un solo registro:
 * se separan en una planificación por mes y una por sesión. Lo que no tiene fecha queda
 * como plantilla, porque la app ordena todo por mes y semana.
 */
export function convertOldRow(v: Obj, id: string, category: string, updated: number): PlanDoc[] {
  const finish = (p: PlanDoc, pid: string): PlanDoc => {
    const noDate = p.kind === 'session' ? !p.month || !p.week || p.day < 0 : p.kind === 'month' ? !p.month : false;
    return { ...p, id: pid, updatedAt: updated, tpl: v.tpl === true || noDate || undefined };
  };

  if (s(v.kind)) {
    let p = convertLegacy(v, category);
    if (p.kind === 'session') {
      const slot = p.month && p.week && p.day >= 0 ? dateOf(p.month, p.week, p.day) : null;
      if (!p.date && slot) p.date = isoDate(slot);
      else if (p.date && !slot) p = moveSession(p, p.date);
    }
    return [finish(p, id)];
  }

  const monthly = isObj(v.monthly) ? v.monthly : {};
  const weekly = isObj(v.weekly) ? v.weekly : {};
  const session = isObj(v.session) ? v.session : {};
  const rows = isObj(v.rows) ? v.rows : {};
  const base = convertLegacy({ ...v, monthly: {}, weekly: {}, session: {} }, category);
  const name = s(v.name, 100).trim() || 'Planificación importada';
  const out: PlanDoc[] = [];

  const months = Array.isArray(monthly.months) ? monthly.months : [];
  const mcells = isObj(monthly.cells) ? monthly.cells : {};
  [MCOL, MCOL2].forEach((cols, i) => {
    const text = s(months[i], 40);
    const ym = guessMonth(text, updated);
    const p: PlanDoc = { ...structuredClone(base), kind: 'month', month: ym, year: ym.slice(0, 4), rows: { tec: strList(rows.m_tec), tac: strList(rows.m_tac) } };
    p.name = text.trim() ? `${name} · ${text.trim()}` : name;
    // Los objetivos del registro van solo con el primer mes
    if (i > 0) p.obj = { tec: [], tac: [], text: '' };
    fillMonth(p, mcells, cols);
    if (hasContent(p)) out.push(finish(p, `${id}-m${i + 1}`));
  });

  const dates = Array.isArray(weekly.dates) ? weekly.dates : [];
  const days = daysWithContent(session);
  // La fecha del registro es la de su sesión; si hay varios días escritos, son de esa misma semana
  const own = /^(20\d\d)-(\d{2})-(\d{2})$/.exec(s(v.date));
  const ownDate = own ? new Date(+own[1], +own[2] - 1, +own[3]) : null;
  const ownFor = (d: number) => (!ownDate ? '' : days.length === 1 ? s(v.date) : isoDate(new Date(ownDate.getFullYear(), ownDate.getMonth(), ownDate.getDate() - ((ownDate.getDay() + 6) % 7) + d)));
  for (const d of days) {
    const p: PlanDoc = {
      ...structuredClone(base),
      kind: 'session',
      month: '',
      week: 0,
      day: d,
      date: '',
      year: '',
      obj: { tec: [], tac: [], text: '' },
      rows: { s_a: strList(rows.s_a), s_b: strList(rows.s_b), s_c: strList(rows.s_c) },
    };
    const iso = guessDate(s(weekly.month, 40), s(dates[d], 20), d, updated) || ownFor(d);
    if (iso) {
      const w = weekInfo(new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8))));
      Object.assign(p, { date: iso, month: w.ym, week: w.n, day: w.weekday, year: w.ym.slice(0, 4), name: sessionName(w.ym, w.n, w.weekday) });
    } else p.name = `${name} · ${DAYS7[d]}`;
    fillDay(p, session, d);
    out.push(finish(p, `${id}-s${d}`));
  }
  return out;
}

/** ¿La planificación antigua tenía algo escrito, dibujado o elegido en cualquiera de sus tablas? */
export function hasOldContent(v: Obj): boolean {
  const written = (part: unknown) => isObj(part) && isObj(part.cells) && Object.values(part.cells).some((x) => s(x).trim());
  const obj = isObj(v.obj) ? v.obj : {};
  return (
    [v.monthly, v.weekly, v.session, v.annual].some(written) ||
    (isObj(v.session) && daysWithContent(v.session).length > 0) ||
    Boolean(s(obj.text).trim()) ||
    strList(obj.tec).length + strList(obj.tac).length > 0
  );
}

/** Filas de la semanal que en la mensual tienen otro nombre. */
const WEEK_ROW: Record<string, string> = { volumen: 'g_volumen', g_saque: 'saque' };

/**
 * Suma lo escrito en una semanal antigua a la mensual, en la columna de esa semana y con el
 * día adelante («Martes: …»). La app ya no tiene planificación semanal.
 */
export function addWeekToMonth(month: PlanDoc, week: PlanDoc): PlanDoc {
  const cells = { ...month.cells };
  const keys = Object.keys(week.cells).sort((a, b) => Number(a.slice(-1)) - Number(b.slice(-1)));
  for (const k of keys) {
    const m = /^(.+)_([0-6])$/.exec(k);
    if (!m) continue;
    const key = `${WEEK_ROW[m[1]] ?? m[1]}_${week.week - 1}`;
    cells[key] = [cells[key]?.trim(), `${DAYS7[Number(m[2])]}: ${week.cells[k].trim()}`].filter(Boolean).join('\n');
  }
  const extra = week.obj.text.trim();
  const text = extra && !month.obj.text.includes(extra) ? [month.obj.text.trim(), `Semana ${week.week}: ${extra}`].filter(Boolean).join('\n') : month.obj.text;
  return { ...month, cells, obj: { ...month.obj, text } };
}

/** ¿La planificación antigua tenía algo escrito en la tabla semanal? (la app ya no usa ese nivel) */
export function hasWeekly(v: Obj): boolean {
  const cells = isObj(v.weekly) && isObj(v.weekly.cells) ? v.weekly.cells : {};
  return Object.values(cells).some((x) => s(x).trim());
}
