import { useMemo, useState, type ReactNode } from 'react';
import { CalendarDays, ChevronDown, ChevronRight, ClipboardCheck, HeartPulse, NotebookPen, Presentation, Settings, UsersRound, Volleyball, type LucideIcon } from 'lucide-react';
import { useApp, useTeam } from '../data/store';
import { addDaysD, cap, dayMins, DAYS7, fmtMin, hasContent, isoDate, MESES, nextSession, rango, todayLabel, weekInfo, playerWords } from '../data/club';
import { CategoryPicker } from '../components/Shell';
import { QuickBoard } from '../components/QuickBoard';
import { navigate } from '../lib/router';
import { plural } from '../lib/util';
import { attendanceSummary } from '../data/stats';
import type { PlanDoc } from '../data/types';
import { usePlanActions } from './plan/actions';
import { TemplateChooser } from './plan/NewPlan';

/** Accesos principales del inicio: seis tarjetas de distinto tamaño sobre el fondo azul y celeste. */
export function HomeBento() {
  const { docs, players, surveys, category } = useTeam();
  const { backend } = useApp();
  const [pick, setPick] = useState(false);
  const [board, setBoard] = useState(false);
  const [tpl, setTpl] = useState<{ kind: 'session'; ym: string; w: number; d: number } | null>(null);
  const { openOrCreate } = usePlanActions();
  const now = weekInfo(new Date());
  const today = isoDate(now.today);
  const busy = useMemo(() => new Set(docs.filter((p) => p.kind === 'session' && !p.trash && !p.tpl && hasContent(p)).map((p) => p.date)), [docs]);
  // El domingo ya se planifica la semana que viene, salvo que ese día haya sesión
  const ahead = now.weekday === 6 && !busy.has(today);
  const w = ahead ? weekInfo(addDaysD(now.today, 1)) : now;
  const days = DAYS7.map((name, i) => ({ name, iso: isoDate(addDaysD(w.mon, i)), n: addDaysD(w.mon, i).getDate() }));
  const next = useMemo(() => nextSession(docs, today), [docs, today]);
  const openDay = (d: number) => {
    if (openOrCreate('session', w.ym, w.n, d) === 'tpl') setTpl({ kind: 'session', ym: w.ym, w: w.n, d });
  };
  const planned = days.filter((d) => busy.has(d.iso)).length;
  const active = players.filter((p) => p.active).length;
  const survey = surveys.some((s) => s.date === today && s.open);

  return (
    <>
      <div className="bento">
        <Tile area="cat" icon={UsersRound} onClick={() => setPick(true)}>
          <span className="bt-sub">Categoría</span>
          <b className="bt-name">
            <span>{category || 'Elegir'}</span> <ChevronDown size={20} aria-hidden />
          </b>
          <span className="bt-sub">{active ? plural(active, `${playerWords(category).one} activ${playerWords(category).o}`, `${playerWords(category).many} activ${playerWords(category).o}s`) : 'Toca para cambiarla'}</span>
        </Tile>

        <section className="btile bt-plan" aria-label="Planificar">
          <button type="button" className="bt-head" onClick={() => navigate(`mes/${w.ym}/${w.n}`)}>
            <span className="nicon">
              <NotebookPen size={24} strokeWidth={1.9} aria-hidden />
            </span>
            <span className="bt-txt">
              <b className="bt-name">
                Planificar <ChevronRight size={20} aria-hidden />
              </b>
              <span className="bt-sub">
                {ahead ? 'Semana que viene' : `Semana ${w.n} de ${w.total}`} · {rango(w)}
              </span>
            </span>
          </button>
          <div className="bt-week">
            {days.map((d, i) => (
              <button
                key={d.iso}
                type="button"
                className={`${busy.has(d.iso) ? 'has' : ''} ${d.iso === today ? 'now' : ''}`}
                aria-label={`${d.name} ${d.n}${d.iso === today ? ', hoy' : ''}: ${busy.has(d.iso) ? 'abrir la sesión' : 'crear sesión'}`}
                onClick={() => openDay(i)}
              >
                <small>{d.name[0]}</small>
                {d.n}
              </button>
            ))}
          </div>
          {next ? <NextRow next={next} today={today} /> : <span className="bt-sub">{planned ? `${plural(planned, 'día', 'días')} con sesión` : 'Toca un día para crear su sesión'}</span>}
        </section>

        <Tile area="board" icon={Presentation} onClick={() => setBoard(true)}>
          <HalfCourt />
          <b className="bt-name">Pizarra</b>
          <span className="bt-sub">Explica una jugada</span>
        </Tile>

        <Tile area="cal" icon={CalendarDays} onClick={() => navigate('calendario')}>
          <b className="bt-name">Calendario</b>
          <span className="bt-sub">
            {cap(todayLabel(now.today))} de {MESES[now.today.getMonth()]}
          </span>
        </Tile>

        <Tile area="well" icon={HeartPulse} onClick={() => navigate('wellness')}>
          <b className="bt-name">Wellness</b>
          <span className="bt-sub">{backend?.kind !== 'cloud' ? 'Cómo llega el equipo' : survey ? 'Encuesta de hoy abierta' : 'Sin encuesta para hoy'}</span>
        </Tile>

        <Tile area="set" icon={Settings} onClick={() => navigate('ajustes')}>
          <b className="bt-name">Ajustes</b>
          <span className="bt-sub">Club y entrenadores</span>
        </Tile>
      </div>
      <CategoryPicker open={pick} onClose={() => setPick(false)} />
      <TemplateChooser target={tpl} onClose={() => setTpl(null)} />
      {board && <QuickBoard onClose={() => setBoard(false)} />}
    </>
  );
}

function Tile({ area, icon: Icon, onClick, children }: { area: string; icon: LucideIcon; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`btile bt-${area}`} onClick={onClick}>
      <span className="nicon">
        <Icon size={24} strokeWidth={1.9} aria-hidden />
      </span>
      <span className="bt-txt">{children}</span>
    </button>
  );
}

/** La próxima sesión, dentro de «Planificar». El día de la práctica suma los accesos para la cancha. */
function NextRow({ next, today }: { next: PlanDoc; today: string }) {
  const { attendance, players } = useTeam();
  const isToday = next.date === today;
  const d = new Date(`${next.date}T00:00`);
  const tomorrow = next.date === isoDate(addDaysD(new Date(`${today}T00:00`), 1));
  const min = dayMins(next.cells).total;
  const goals = [...next.obj.tec, ...next.obj.tac];
  const roster = players.filter((p) => p.active).map((p) => p.id);
  const att = attendanceSummary(
    attendance.find((a) => a.sessionId === next.id),
    roster,
  );
  return (
    <div className="bt-next">
      <button type="button" onClick={() => navigate(`p/${next.id}`)}>
        <span>
          <small>{isToday ? 'Sesión de hoy' : 'Próxima sesión'}</small>
          <b>
            {isToday ? cap(todayLabel(d)) : tomorrow ? `Mañana, ${todayLabel(d)}` : `${cap(todayLabel(d))} de ${MESES[d.getMonth()]}`}
            {next.tStart && ` · ${next.tStart}`}
          </b>
          <small>
            {next.place && `${next.place} · `}
            {min ? fmtMin(min) : 'Sin minutos todavía'}
            {goals.length > 0 && ` · ${goals[0]}${goals.length > 1 ? ` y ${goals.length - 1} más` : ''}`}
          </small>
        </span>
        <ChevronRight size={20} aria-hidden />
      </button>
      {isToday && (
        <div>
          {min > 0 && (
            <button type="button" className="go" onClick={() => navigate(`p/${next.id}/cancha`)}>
              <Volleyball size={18} aria-hidden /> En la cancha
            </button>
          )}
          <button type="button" onClick={() => navigate(`p/${next.id}/asistencia`)}>
            <ClipboardCheck size={18} aria-hidden /> Asistencia{att.marked ? ` ${att.present}/${roster.length}` : ''}
          </button>
        </div>
      )}
    </div>
  );
}

/** Media cancha con una jugada: recepción, armado y ataque. */
function HalfCourt() {
  return (
    <svg className="bt-court" viewBox="0 0 120 124" fill="none" stroke="currentColor" aria-hidden>
      <path d="M4 12H116" strokeWidth="3" />
      <path d="M12 12V120H108V12M12 48H108" strokeWidth="1.5" opacity=".7" />
      <path d="M40 98Q52 62 74 28" strokeWidth="2" strokeDasharray="5 5" />
      <path d="M70 24Q48 10 28 26" strokeWidth="2" strokeDasharray="5 5" />
      <g fill="currentColor" stroke="none">
        <circle cx="38" cy="102" r="6" />
        <circle cx="76" cy="25" r="6" />
        <circle className="hit" cx="24" cy="30" r="7" />
      </g>
    </svg>
  );
}
