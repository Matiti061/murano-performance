import { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useTeam } from '../data/store';
import { Bars, WeekCols } from '../components/Charts';
import { Button, EmptyState } from '../components/ui';
import { plural } from '../lib/util';
import { blockMins, monthLabel, monthWeeks, ymNow } from '../data/club';
import type { Attendance, PlanDoc } from '../data/types';
import { fundMinutes, libByName, NO_FUND } from '../data/funds';
import { attendanceFacts, sessionFacts } from '../data/stats';
import { navigate } from '../lib/router';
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
    // En un mes van todas sus semanas, también las vacías; en la temporada, solo las que tienen sesiones
    if (per !== 'all') monthWeeks(per).forEach((w) => m.has(`${per}|${w.n}`) || m.set(`${per}|${w.n}`, []));
    return [...m.keys()].sort().map((k) => {
      const l = m.get(k)!;
      const [mm, w] = k.split('|');
      const real = l.filter((r) => r.real !== null);
      const load = l.filter((r) => r.load !== null);
      return {
        label: per === 'all' && mm ? `S${w} ${monthLabel(mm).slice(0, 3).toLowerCase()}` : `Sem. ${w}`,
        plan: l.length ? l.reduce((s, r) => s + r.plan, 0) : null,
        real: real.length ? Math.round(real.reduce((s, r) => s + r.real!, 0)) : null,
        load: load.length ? load.reduce((s, r) => s + r.load!, 0) : null,
      };
    });
  }, [set, per]);

  const tot = t.cls.reduce((a, b) => a + b, 0) || 1;
  const fund = Object.entries(t.fund).sort((a, b) => Number(a[0] === NO_FUND) - Number(b[0] === NO_FUND) || b[1] - a[1]);
  const fmax = Math.max(1, ...fund.map((x) => x[1]));
  const cumPct = t.cumN ? Math.round((t.cumOk / t.cumN) * 100) : null;

  return (
    <HomeFrame
      section="analisis"
      title="Análisis"
      sub={category}
      actions={
        rows.length > 0 && (
          <div className="filters">
            {coaches.length > 1 && (
              <select className="input" aria-label="Entrenador" value={coach} onChange={(e) => setCoach(e.target.value)}>
                <option value="">Todos los entrenadores</option>
                {coaches.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
            <select className="input" aria-label="Período" value={per} onChange={(e) => setPer(e.target.value)}>
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
              <option value="all">Temporada completa</option>
            </select>
          </div>
        )
      }
    >
      {!rows.length ? (
        <EmptyState
          icon={BarChart3}
          title="Todavía no hay sesiones para analizar"
          text="Planifica una sesión y, después de entrenar, evalúala. Aquí verás los minutos, la carga y lo que más has trabajado."
          action={<Button onClick={() => navigate('')}>Ir a las planificaciones</Button>}
        />
      ) : !set.length ? (
        <EmptyState
          icon={BarChart3}
          title="No hay sesiones con esos filtros"
          text="Prueba con otro mes o con todos los entrenadores."
          action={
            <Button
              onClick={() => {
                setCoach('');
                setPer('all');
              }}
            >
              Ver la temporada completa
            </Button>
          }
        />
      ) : (
        <>
          <div className="ank">
            {(
              [
                ['Sesiones', t.ses, t.ev ? plural(t.ev, 'evaluada', 'evaluadas') : 'sin evaluar'],
                ['Min planificados', t.plan, 'en total'],
                ['Min ejecutados', t.ev ? Math.round(t.real) : '–', t.ev ? `en ${plural(t.ev, 'sesión', 'sesiones')}` : 'sin evaluar'],
                ['Exigencia (RPE)', t.rpeN ? dec1(t.rpeS / t.rpeN) : '–', 'promedio, de 1 a 10'],
                ['Carga', t.load || '–', 'minutos × RPE'],
                ['Presentes', t.presN ? dec1(t.pres / t.presN) : '–', 'promedio por sesión'],
              ] as const
            ).map(([l, v, note]) => (
              <div key={l}>
                <small>{l}</small>
                <b>{typeof v === 'number' ? v.toLocaleString('es-CL') : v}</b>
                <small>{note}</small>
              </div>
            ))}
          </div>
          <p className="hint anx">
            <b>RPE:</b> qué tan exigente fue la sesión, de 1 (muy suave) a 10 (máximo). <b>Carga:</b> minutos × RPE. Sirve para comparar semanas y no subir el
            esfuerzo de golpe.
          </p>
          <div className="ang five">
            <div className="anc">
              <h3>Minutos por semana</h3>
              <WeekCols
                rows={weeks.map((w) => ({ label: w.label, values: [w.plan, w.real] }))}
                series={[
                  { name: 'Planificados', color: 'var(--ch-plan)' },
                  { name: 'Ejecutados', color: 'var(--ch-real)' },
                ]}
              />
            </div>
            <div className="anc">
              <h3>Carga por semana</h3>
              <p className="hint">Minutos ejecutados × RPE</p>
              <WeekCols rows={weeks.map((w) => ({ label: w.label, values: [w.load] }))} series={[{ name: 'Carga', color: 'var(--ch-real)' }]} />
            </div>
            <div className="anc">
              <h3>Distribución de contenidos</h3>
              <Bars
                wide
                rows={AN_CLS.map(([label, , color], i) => {
                  const pct = Math.round((t.cls[i] / tot) * 100);
                  return { label, pct, text: t.cls[i] ? `${t.cls[i]} min · ${pct}%` : 'Nada', color };
                })}
              />
            </div>
            <div className="anc">
              <h3>Minutos por fundamento</h3>
              {fund.length ? (
                <>
                  <Bars rows={fund.map(([k, v]) => ({ label: k, pct: (v / fmax) * 100, text: `${Math.round(v)} min`, color: 'var(--ch-real)' }))} />
                  <p className="hint" style={{ marginTop: 10 }}>Sale de cada ejercicio: su fundamento en la biblioteca, su título o su objetivo. Si no lo dice, usa los objetivos técnicos de la sesión.</p>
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
                  <div className="bigpct">
                    <b>{cumPct}%</b>
                    <i aria-hidden>
                      <span style={{ width: `${cumPct}%` }} />
                    </i>
                  </div>
                  <p className="hint">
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
