import { useMemo, useState } from 'react';
import { HeartPulse, Link2 } from 'lucide-react';
import { useApp, useTeam } from '../data/store';
import { hasContent, inUse, nextSession, svAlerts, svIsOpen, todayLabel, playerWords } from '../data/club';
import { liveAttendance, teamAttendancePct } from '../data/stats';
import { addDays, todayISO } from '../lib/util';
import { navigate } from '../lib/router';
import { Button } from '../components/ui';
import { useFeedback } from '../components/feedback';
import { useCreateSurvey, useResponses, shareSurvey } from './wellness/api';
import type { PlanDoc } from '../data/types';

/** Estadísticas y wellness del día. La próxima sesión va en la tarjeta «Planificar». */
export function Dashboard() {
  const { docs, players, attendance, surveys, myCats, category } = useTeam();
  const { backend } = useApp();
  const live = useMemo(() => docs.filter((p) => !p.trash && !p.tpl && inUse(p)), [docs]);
  const done = live.filter(hasContent);
  const active = players.filter((p) => p.active);
  const today = todayISO();
  const att30 = teamAttendancePct(
    liveAttendance(attendance, docs).filter((a) => a.date >= addDays(today, -30) && a.date <= today),
    new Set(active.map((p) => p.id)),
  );

  const next = useMemo(() => nextSession(docs, today), [docs, today]);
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
          <span>{`${playerWords(category).Many} activ${playerWords(category).o}s`}</span>
        </button>
        <button type="button" className="hstat" onClick={() => navigate('carpetas')}>
          <b>{myCats.length}</b>
          <span>{myCats.length === 1 ? 'Categoría' : 'Categorías'}</span>
        </button>
      </div>

      <div className="dash">
        {backend?.kind === 'cloud' ? (
          <WellnessCard next={next} surveyId={survey?.id} />
        ) : (
          <div className="dcard well">
            <h3>Wellness</h3>
            <p className="dmeta">
              Los links de wellness para {playerWords(category).the} {playerWords(category).many} necesitan una cuenta (la app está en modo «sin cuenta»). Inicia sesión desde Ajustes para usarlos.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

function WellnessCard({ next, surveyId }: { next?: PlanDoc; surveyId?: string }) {
  const { demo } = useApp();
  const { players, surveys, category } = useTeam();
  const { toast } = useFeedback();
  const createSurvey = useCreateSurvey();
  const [busy, setBusy] = useState(false);
  const { list } = useResponses(surveyId);
  const survey = surveys.find((s) => s.id === surveyId);
  const roster = players.filter((p) => p.active);
  const active = roster.length;
  const ids = new Set((list ?? []).map((r) => r.playerId));
  const answered = roster.filter((p) => ids.has(p.id)).length;
  const guests = (list?.length ?? 0) - answered;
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
          Crea un link y compártelo por WhatsApp: cada {playerWords(category).one} escribe o elige su nombre y responde el wellness del club (sueño, fatiga, dolor, estrés, ánimo,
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
        {list === null ? '…' : active ? `${answered} de ${active} respondieron${guests ? ` y ${guests} fuera del plantel` : ''}` : `${list.length} respondieron`}
        {!svIsOpen(survey, todayISO()) && ' · cerrada'}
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
          {demo ? 'Ver como jugadora' : 'Compartir link'}
        </Button>
      </div>
    </div>
  );
}
