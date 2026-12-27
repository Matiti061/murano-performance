import { useMemo, useState } from 'react';
import { useTeam } from '../data/store';
import { blockMins, monthLabel, ymNow } from '../data/club';
import type { Attendance, PlanDoc } from '../data/types';
import { fundMinutes, libByName, NO_FUND } from '../data/funds';
import { attendanceFacts, sessionFacts } from '../data/stats';
import { HomeFrame } from './HomeFrame';

const AN_CLS: [string, string[], string][] = [
  ['Técnico', ['tec1', 'act', 'actb', 'tec2', 'mact', 'mbal', 'mtec', 'mcal'], 'var(--s-tec)'],
  ['Táctico (sintéticos)', ['sin1', 'sin2', 'sin3', 'sin4'], 'var(--s-tac)'],
  ['Juego global y reducido', ['alta', 'sinp', 'conp', 'blo', 'm11', 'm22', 'm33', 'm44', 'mfin'], 'var(--s-com)'],
  ['Preparación física', ['gym'], 'var(--s-fis)'],
  ['Kinesiología', ['kmov', 'kfor', 'kest'], 'var(--s-kin)'],
];

const dec1 = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const COURT = AN_CLS.slice(0, 3).flatMap(([, ids]) => ids);

interface Row {
  id: string;
  month: string;
  week: number;
  coach: string;
  cls: number[];
  plan: number;
  real: number | null;
  rpe: number | null;
  cum: number | null;
  present: number | null;
  load: number | null;
  fund: Record<string, number>;
}

function prep(p: PlanDoc, att: Attendance | undefined, lib: ReturnType<typeof libByName>): Row {
  const n = blockMins(p.cells);
  const cls = AN_CLS.map(([, ids]) => ids.reduce((s, k) => s + n(k), 0));
  const e = p.eval;
  const done = Boolean(e?.done);
  const real = done && e?.real !== undefined ? e.real : null;
  // La asistencia ya sabe cuántos fueron y, si se anotó por jugador, el RPE promedio
  const facts = sessionFacts(p, att);
  const rpe = (done ? facts.rpe : attendanceFacts(att).rpe) ?? null;
  return {
    id: p.id,
    month: p.month,
    week: p.week,
    coach: p.coach || 'Sin entrenador',
    cls,
    plan: cls.reduce((a, b) => a + b, 0),
    real,
    rpe,
    cum: done && e?.cum ? Number(e.cum) : null,
    present: facts.present ?? null,
    load: real !== null && rpe !== null ? Math.round(real * rpe) : null,
    fund: fundMinutes(p, COURT, lib),
  };
}

function Cols({ a, b, labels, c1, c2 }: { a: number[]; b?: number[]; labels: string[]; c1: string; c2?: string }) {
  const m = Math.max(1, ...a, ...(b ?? []));
  return (
    <>
      <div className="ancols">
        {a.map((v, i) => (
          <div key={i} title={`${labels[i]}: ${v}${b ? ` plan · ${b[i]} real` : ''}`}>
            <i style={{ height: `${Math.round((v / m) * 100)}%`, background: c1, width: b ? undefined : '55%' }} />
            {b && <i style={{ height: `${Math.round((b[i] / m) * 100)}%`, background: c2 }} />}
          </div>
        ))}
      </div>
      <div className="anlb">
        {labels.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
    </>
  );
}

/** Análisis de las sesiones de la categoría: volumen, carga, contenidos y cumplimiento. */
export function AnalysisScreen() {
  const { docs, category, attendance, exercises } = useTeam();
  const rows = useMemo(() => {
    const att = new Map(attendance.map((a) => [a.sessionId, a]));
    const lib = libByName(exercises);
    return docs.filter((p) => p.kind === 'session' && !p.trash && !p.tpl).map((p) => prep(p, att.get(p.id), lib));
  }, [docs, attendance, exercises]);
  const months = [...new Set(rows.map((r) => r.month).filter(Boolean))].sort().reverse();
  const coaches = [...new Set(rows.map((r) => r.coach))].sort();
  const [per, setPer] = useState(() => (months.includes(ymNow()) ? ymNow() : (months[0] ?? 'all')));
  const [coach, setCoach] = useState('');
  const set = rows.filter((r) => (!coach || r.coach === coach) && (per === 'all' || r.month === per));

  const t = useMemo(() => {
    const o = { ses: set.length, ev: 0, plan: 0, real: 0, load: 0, rpeS: 0, rpeN: 0, cls: AN_CLS.map(() => 0), cumOk: 0, cumN: 0, pres: 0, presN: 0, fund: {} as Record<string, number> };
    for (const r of set) {
      o.plan += r.plan;
      r.cls.forEach((v, i) => (o.cls[i] += v));
      if (r.real !== null) {
        o.real += r.real;
        o.ev++;
      }
      if (r.load !== null) o.load += r.load;
      if (r.rpe !== null) {
        o.rpeS += r.rpe;
        o.rpeN++;
      }
      if (r.cum !== null) {
        o.cumN++;
        if (r.cum >= 2) o.cumOk++;
      }
      if (r.present !== null) {
        o.pres += r.present;
        o.presN++;
      }
      for (const [k, v] of Object.entries(r.fund)) o.fund[k] = (o.fund[k] ?? 0) + v;
    }
    return o;
  }, [set]);

  const weeks = useMemo(() => {
    const m = new Map<string, Row[]>();
    set.forEach((r) => m.set(`${r.month}|${r.week}`, [...(m.get(`${r.month}|${r.week}`) ?? []), r]));
    return [...m.keys()].sort().map((k) => {
      const l = m.get(k)!;
      const [mm, w] = k.split('|');
      return {
        label: `S${w} ${mm ? monthLabel(mm).slice(0, 3) : ''}`,
        plan: l.reduce((s, r) => s + r.plan, 0),
        real: Math.round(l.reduce((s, r) => s + (r.real ?? 0), 0)),
        load: l.reduce((s, r) => s + (r.load ?? 0), 0),
      };
    });
  }, [set]);

  const tot = t.cls.reduce((a, b) => a + b, 0) || 1;
  const fund = Object.entries(t.fund).sort((a, b) => Number(a[0] === NO_FUND) - Number(b[0] === NO_FUND) || b[1] - a[1]);
  const fmax = Math.max(1, ...fund.map((x) => x[1]));
  const cumPct = t.cumN ? Math.round((t.cumOk / t.cumN) * 100) : null;

  return (
    <HomeFrame section="analisis">
      <div className="calbar">
        <h1 className="caltit">Análisis · {category}</h1>
        <select className="input" style={{ width: 'auto' }} aria-label="Entrenador" value={coach} onChange={(e) => setCoach(e.target.value)}>
          <option value="">Todos los entrenadores</option>
          {coaches.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select className="input" style={{ width: 'auto' }} aria-label="Período" value={per} onChange={(e) => setPer(e.target.value)}>
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
          <option value="all">Temporada completa</option>
        </select>
      </div>
      {!set.length ? (
        <p className="hint">No hay sesiones con esos filtros. El análisis usa las sesiones de cada día (tabla «Sesión») y su evaluación posterior.</p>
      ) : (
        <>
          <div className="ank">
            {(
              [
                ['Min planificados', t.plan],
                ['Min ejecutados', t.ev ? Math.round(t.real) : '–'],
                ['Sesiones', `${t.ses}${t.ev ? ` (${t.ev} evaluadas)` : ''}`],
                ['Exigencia promedio (RPE)', t.rpeN ? dec1(t.rpeS / t.rpeN) : '–'],
                ['Carga', t.load || '–'],
                ['Presentes por sesión', t.presN ? dec1(t.pres / t.presN) : '–'],
              ] as const
            ).map(([l, v]) => (
              <div key={l}>
                <small>{l}</small>
                <b>{v}</b>
              </div>
            ))}
          </div>
          <p className="hint anx">
            <b>RPE:</b> qué tan exigente fue la sesión, de 1 (muy suave) a 10 (máximo). <b>Carga:</b> minutos × RPE. Sirve para comparar semanas y no subir el
            esfuerzo de golpe.
          </p>
          <div className="ang">
            <div className="anc">
              <h3>Volumen semanal (min)</h3>
              <Cols a={weeks.map((w) => w.plan)} b={weeks.map((w) => w.real)} labels={weeks.map((w) => w.label)} c1="#85b7eb" c2="var(--navy)" />
              <p className="hint" style={{ marginTop: 8 }}>
                Celeste: planificado · Azul: ejecutado
              </p>
            </div>
            <div className="anc">
              <h3>Carga por semana</h3>
              <Cols a={weeks.map((w) => w.load)} labels={weeks.map((w) => w.label)} c1="var(--accent)" />
              <p className="hint" style={{ marginTop: 8 }}>
                Minutos reales × RPE
              </p>
            </div>
            <div className="anc">
              <h3>Distribución de contenidos</h3>
              {AN_CLS.map(([label, , color], i) => (
                <div key={label} className="anr">
                  <span>{label}</span>
                  <i style={{ width: `${Math.round((t.cls[i] / tot) * 52)}%`, background: color }} />
                  <em>
                    {t.cls[i]} · {Math.round((t.cls[i] / tot) * 100)}%
                  </em>
                </div>
              ))}
            </div>
            <div className="anc">
              <h3>Minutos por fundamento</h3>
              {fund.length ? (
                <>
                  {fund.map(([k, v]) => (
                    <div key={k} className="anr">
                      <span>{k}</span>
                      <i style={{ width: `${Math.round((v / fmax) * 52)}%`, background: 'var(--sky)' }} />
                      <em>{Math.round(v)}</em>
                    </div>
                  ))}
                  <p className="hint">Sale de cada ejercicio: su fundamento en la biblioteca, su título o su objetivo. Si no lo dice, usa los objetivos técnicos de la sesión.</p>
                </>
              ) : (
                <p className="hint">Sin minutos de cancha registrados.</p>
              )}
            </div>
            <div className="anc">
              <h3>Cumplimiento de objetivos</h3>
              {cumPct === null ? (
                <p className="hint">Aún no hay sesiones evaluadas.</p>
              ) : (
                <>
                  <div style={{ fontSize: 34, fontWeight: 800, fontFamily: 'var(--font-display)' }}>{cumPct}%</div>
                  <div style={{ height: 10, background: 'var(--surface-sunken)', borderRadius: 5, overflow: 'hidden' }}>
                    <i style={{ display: 'block', height: '100%', width: `${cumPct}%`, background: 'var(--accent)' }} />
                  </div>
                  <p className="hint" style={{ marginTop: 6 }}>
                    {t.cumOk} de {t.cumN} sesiones evaluadas cumplieron casi todo o todo el objetivo.
                  </p>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </HomeFrame>
  );
}
