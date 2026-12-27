import { useMemo, useState } from 'react';
import { ClipboardCheck, HeartPulse, Link2, PlayCircle, Volleyball } from 'lucide-react';
import { useApp, useTeam } from '../data/store';
import { dayMins, fmtMin, hasContent, inUse, svAlerts, todayLabel, weekInfo } from '../data/club';
import { teamAttendancePct } from '../data/stats';
import { addDays, todayISO } from '../lib/util';
import { navigate } from '../lib/router';
import { Button } from '../components/ui';
import { useFeedback } from '../components/feedback';
import { useI18n } from '../lib/i18n';
import { useCreateSurvey, useResponses, shareSurvey } from './wellness/api';
import type { PlanDoc } from '../data/types';

/** Estadísticas y tarjetas del día (próxima sesión y wellness). */
export function Dashboard() {
  const { docs, players, attendance, surveys, myCats, category } = useTeam();
  const { backend } = useApp();
  const { fmtDate } = useI18n();
  const live = useMemo(() => docs.filter((p) => !p.trash && !p.tpl && inUse(p)), [docs]);
  const done = live.filter(hasContent);
  const active = players.filter((p) => p.active);
  const today = todayISO();
  const att30 = teamAttendancePct(
    attendance.filter((a) => a.date >= addDays(today, -30) && a.date <= today),
    new Set(active.map((p) => p.id)),
  );

  const next = useMemo(
    () =>
      live
        .filter((p) => p.kind === 'session' && p.date && p.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date) || a.tStart.localeCompare(b.tStart))[0],
    [live, today],
  );
  const survey = useMemo(() => {
    const list = [...surveys].sort((a, b) => b.createdAt - a.createdAt);
    return (next && list.find((s) => s.sessionId === next.id)) || list.find((s) => s.date === today);
  }, [surveys, next, today]);

  const counts = { month: 0, week: 0, session: 0, year: 0, match: 0 };
  done.forEach((p) => counts[p.kind]++);
  const breakdown = [
    counts.month && `${counts.month} ${counts.month === 1 ? 'mensual' : 'mensuales'}`,
    counts.session && `${counts.session} ${counts.session === 1 ? 'sesión' : 'sesiones'}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <div className="hstats">
        <div className="hstat">
          <b>{done.length}</b>
          <span>{done.length === 1 ? 'Planificación hecha' : 'Planificaciones hechas'}</span>
          <small>{breakdown || category || 'Vacía'}</small>
        </div>
        <button type="button" className="hstat acc" onClick={() => navigate('asistencia')}>
          <b>{att30 === null ? '–' : `${att30}%`}</b>
          <span>Asistencia (30 días)</span>
        </button>
        <button type="button" className="hstat ok" onClick={() => navigate('plantel')}>
          <b>{active.length}</b>
          <span>Jugadores activos</span>
        </button>
        <button type="button" className="hstat" onClick={() => navigate('carpetas')}>
          <b>{myCats.length}</b>
          <span>{myCats.length === 1 ? 'Categoría' : 'Categorías'}</span>
        </button>
      </div>

      <div className="dash">
        <NextSession next={next} fmtDate={fmtDate} />
        {backend?.kind === 'cloud' ? (
          <WellnessCard next={next} surveyId={survey?.id} />
        ) : (
          <div className="dcard well">
            <h3>Wellness</h3>
            <p className="dmeta">
              Los links de wellness para las jugadoras necesitan una cuenta (la app está en modo «sin cuenta»). Inicia sesión desde Ajustes para usarlos.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

function NextSession({ next, fmtDate }: { next?: PlanDoc; fmtDate: (iso: string, o?: Intl.DateTimeFormatOptions) => string }) {
  const { attendance, players } = useTeam();
  if (!next) {
    const now = weekInfo(new Date());
    return (
      <div className="dcard now">
        <h3>Próxima sesión</h3>
        <p className="dtitle">No hay sesiones planificadas</p>
        <p className="dmeta">Elige un día de esta semana y arma la sesión. Así el equipo sabe qué viene.</p>
        <div className="dbtns">
          <Button variant="accent" onClick={() => navigate(`mes/${now.ym}/${now.n}`)}>
            Planificar esta semana
          </Button>
        </div>
      </div>
    );
  }
  const isToday = next.date === todayISO();
  const m = dayMins(next.cells);
  const a = attendance.find((x) => x.sessionId === next.id);
  const marked = a ? Object.keys(a.records).length : 0;
  const active = players.filter((p) => p.active).length;
  const d = new Date(`${next.date}T00:00`);
  return (
    <div className="dcard now">
      <h3>{isToday ? `Hoy · ${todayLabel(d)}` : 'Próxima sesión'}</h3>
      <p className="dtitle">{next.name}</p>
      <p className="dmeta">
        {!isToday && `${fmtDate(next.date, { weekday: 'long', day: 'numeric', month: 'long' })} · `}
        {next.tStart ? `${next.tStart}${next.tEnd ? ` a ${next.tEnd}` : ''} · ` : ''}
        {m.total ? `${fmtMin(m.total)} planificados (cancha ${fmtMin(m.cancha)})` : 'Sin minutos cargados'}
      </p>
      {(next.obj.tec.length > 0 || next.obj.tac.length > 0) && (
        <div className="chips">
          {[...next.obj.tec, ...next.obj.tac].slice(0, 6).map((o) => (
            <span key={o} className="chip">
              {o}
            </span>
          ))}
        </div>
      )}
      <div className="dbtns">
        <Button variant="accent" icon={PlayCircle} onClick={() => navigate(`p/${next.id}`)}>
          Abrir sesión
        </Button>
        {isToday && m.total > 0 && (
          <Button icon={Volleyball} onClick={() => navigate(`p/${next.id}/cancha`)}>
            En la cancha
          </Button>
        )}
        <Button icon={ClipboardCheck} onClick={() => navigate(`p/${next.id}/asistencia`)}>
          Asistencia{marked ? ` ${marked}/${active}` : ''}
        </Button>
      </div>
    </div>
  );
}

function WellnessCard({ next, surveyId }: { next?: PlanDoc; surveyId?: string }) {
  const { players, surveys, category } = useTeam();
  const { toast } = useFeedback();
  const createSurvey = useCreateSurvey();
  const [busy, setBusy] = useState(false);
  const { list } = useResponses(surveyId);
  const survey = surveys.find((s) => s.id === surveyId);
  const active = players.filter((p) => p.active).length;
  const alerts = list ? svAlerts(list) : [];

  const create = async () => {
    setBusy(true);
    try {
      const s = await createSurvey({
        title: next ? `Wellness · ${next.name}` : `Wellness · ${todayLabel(new Date())}`,
        date: next?.date ?? todayISO(),
        sessionId: next?.id,
        kinds: ['club'],
      });
      toast('Link de wellness creado', 'success');
      shareSurvey(s, category);
    } catch {
      toast('No se pudo crear el link. Revisa tu conexión.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!survey)
    return (
      <div className="dcard well">
        <h3>Wellness antes del entrenamiento</h3>
        <p className="dtitle">{next ? 'Sin encuesta para la próxima sesión' : 'Sin encuesta para hoy'}</p>
        <p className="dmeta">
          Crea un link y compártelo por WhatsApp: cada jugadora escribe o elige su nombre y responde el wellness del club (sueño, fatiga, dolor, estrés, ánimo,
          molestias y preparación).
        </p>
        <div className="dbtns">
          <Button variant="accent" icon={Link2} onClick={create} disabled={busy}>
            Crear link de wellness
          </Button>
          {!active && <span className="hint">Si cargas el plantel, podrán elegir su nombre.</span>}
        </div>
      </div>
    );

  return (
    <div className="dcard well">
      <h3>Wellness · {survey.title.replace(/^Wellness · /, '')}</h3>
      <p className="dtitle">
        {list === null ? '…' : active ? `${list.length} de ${active} respondieron` : `${list.length} respondieron`}
        {!survey.open && ' · cerrada'}
      </p>
      {alerts.length > 0 ? (
        <ul className="alerts">
          {alerts.slice(0, 3).map((a) => (
            <li key={a.playerId} className={a.level === 'red' ? 'al-red' : ''}>
              <b>{a.name}</b>
              <span>{a.w.join(' · ')}</span>
            </li>
          ))}
          {alerts.length > 3 && <li>y {alerts.length - 3} más</li>}
        </ul>
      ) : (
        <p className="dmeta">{list?.length ? 'Ninguna respuesta pide atención.' : 'Todavía nadie responde. Comparte el link.'}</p>
      )}
      <div className="dbtns">
        <Button icon={HeartPulse} onClick={() => navigate(`wellness/${survey.id}`)}>
          Ver respuestas
        </Button>
        <Button icon={Link2} onClick={() => shareSurvey(survey, category)}>
          Compartir link
        </Button>
      </div>
    </div>
  );
}
