// Importa planificaciones exportadas desde la app anterior de Murano Performance
// (la del archivo único) y las convierte al formato actual.

import { blankDoc, emptyEval } from './club';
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

/** Columnas del mes en la app anterior (primer mes). */
const MCOL = [0, 1, 2, 3, 8];

// Cancha de la app anterior: horizontal, x 50..750 (18 m) e y 45..395 (9 m).
const toY = (cx: number) => Math.round((18 - ((cx - 50) / 700) * 18) * 100) / 100;
const toX = (cy: number) => Math.round((((cy - 45) / 350) * 9) * 100) / 100;
const COLOR = /^#[0-9a-fA-F]{6}$/;

function convertShapes(list: unknown): Drawing | undefined {
  if (!Array.isArray(list)) return undefined;
  const shapes: Shape[] = [];
  let half = false;
  for (const raw of list.slice(0, 300)) {
    if (!isObj(raw)) continue;
    const c = COLOR.test(s(raw.c)) ? s(raw.c) : '#0f2137';
    switch (raw.t) {
      case 'court':
        half = Boolean(raw.h);
        break;
      case 'player':
        shapes.push({ t: 'player', id: uid(), x: toX(n(raw.y)), y: toY(n(raw.x)), team: 'A', label: String(Math.max(1, Math.min(99, n(raw.n) || 1))) });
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
        if (a.length === 4)
          shapes.push({ t: 'arrow', id: uid(), x1: toX(a[1]), y1: toY(a[0]), x2: toX(a[3]), y2: toY(a[2]), kind: raw.d ? 'ball' : 'move' });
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
        if (s(raw.s).trim()) shapes.push({ t: 'text', id: uid(), x: toX(n(raw.y)), y: toY(n(raw.x)), text: s(raw.s, 60), color: c });
        break;
    }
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

/** ¿El texto es una planificación exportada desde la app anterior? */
export function isLegacyPlan(v: unknown): v is Obj {
  return isObj(v) && isObj(v.monthly) && isObj(v.weekly) && isObj(v.session);
}

/** Convierte una planificación de la app anterior. Usa `category` si la original no tiene. */
export function convertLegacy(v: Obj, category: string): PlanDoc {
  const kindRaw = s(v.kind);
  const kind: DocKind = (['year', 'month', 'week', 'session'] as const).includes(kindRaw as DocKind) ? (kindRaw as DocKind) : 'month';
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
  const sc = isObj(session.cells) ? session.cells : {};

  if (kind === 'month') {
    for (const [k, val] of Object.entries(mc)) {
      const m = /^(.+)_(\d+)$/.exec(k);
      if (!m) continue;
      const j = MCOL.indexOf(Number(m[2]));
      if (j >= 0 && s(val).trim()) p.cells[`${m[1]}_${j}`] = s(val);
    }
    p.rows = { tec: strList(rows.m_tec), tac: strList(rows.m_tac) };
  } else if (kind === 'week') {
    for (const [k, val] of Object.entries(wc)) if (/^.+_[0-6]$/.test(k) && s(val).trim()) p.cells[k] = s(val);
    p.rows = { tec: strList(rows.w_tec), tac: strList(rows.w_tac) };
  } else if (kind === 'session') {
    const d = p.day >= 0 ? p.day : 0;
    for (const [k, val] of Object.entries(sc)) {
      const m = /^([a-z0-9]+)\|(\d)\|([mt])$/.exec(k);
      if (m && Number(m[2]) === d && s(val).trim()) p.cells[`${m[1]}|${m[3]}`] = s(val);
    }
    const draw = isObj(session.draw) ? session.draw : {};
    for (const [k, list] of Object.entries(draw)) {
      const m = /^([a-z0-9]+)\|(\d)$/.exec(k);
      if (!m || Number(m[2]) !== d) continue;
      const dr = convertShapes(list);
      if (dr) p.draw[m[1]] = dr;
    }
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
