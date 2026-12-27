import { useMemo, useState, type ReactNode } from 'react';
import { CalendarDays, ChevronDown, HeartPulse, NotebookPen, Presentation, Settings, UsersRound, type LucideIcon } from 'lucide-react';
import { useApp, useTeam } from '../data/store';
import { addDaysD, cap, DAYS7, hasContent, isoDate, MESES, rango, todayLabel, weekInfo } from '../data/club';
import { CategoryPicker } from '../components/Shell';
import { QuickBoard } from '../components/QuickBoard';
import { navigate } from '../lib/router';
import { plural } from '../lib/util';

/** Accesos principales del inicio: seis tarjetas de distinto tamaño sobre el fondo azul y celeste. */
export function HomeBento() {
  const { docs, players, surveys, category } = useTeam();
  const { backend } = useApp();
  const [pick, setPick] = useState(false);
  const [board, setBoard] = useState(false);
  const w = weekInfo(new Date());
  const today = isoDate(w.today);
  const days = DAYS7.map((name, i) => ({ name, iso: isoDate(addDaysD(w.mon, i)), n: addDaysD(w.mon, i).getDate() }));
  const busy = useMemo(() => new Set(docs.filter((p) => p.kind === 'session' && !p.trash && !p.tpl && hasContent(p)).map((p) => p.date)), [docs]);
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
          <span className="bt-sub">{active ? plural(active, 'jugador activo', 'jugadores activos') : 'Toca para cambiarla'}</span>
        </Tile>

        <Tile area="plan" icon={NotebookPen} onClick={() => navigate(`mes/${w.ym}/${w.n}`)}>
          <b className="bt-name">Planificar</b>
          <span className="bt-sub">
            Semana {w.n} de {w.total} · {rango(w)}
          </span>
          <span className="bt-week" aria-hidden>
            {days.map((d) => (
              <span key={d.iso} className={`${busy.has(d.iso) ? 'has' : ''} ${d.iso === today ? 'now' : ''}`}>
                <small>{d.name[0]}</small>
                {d.n}
              </span>
            ))}
          </span>
          <span className="bt-sub">{planned ? `${plural(planned, 'día', 'días')} con sesión` : 'Sin sesiones esta semana'}</span>
        </Tile>

        <Tile area="board" icon={Presentation} onClick={() => setBoard(true)}>
          <HalfCourt />
          <b className="bt-name">Pizarra</b>
          <span className="bt-sub">Explica una jugada</span>
        </Tile>

        <Tile area="cal" icon={CalendarDays} onClick={() => navigate('calendario')}>
          <b className="bt-name">Calendario</b>
          <span className="bt-sub">
            {cap(todayLabel(w.today))} de {MESES[w.today.getMonth()]}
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
