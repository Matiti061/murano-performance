import { useEffect, useMemo, useState } from 'react';
import { useTeam } from '../data/store';
import { addDaysD, blankEvent, cap, DAYS7, isoDate, MESES, weekInfo } from '../data/club';
import { slotLabel, slotOn } from '../data/schedule';
import type { ClubEvent, DocKind } from '../data/types';
import { Button, Segmented } from '../components/ui';
import { navigate } from '../lib/router';
import { HomeFrame } from './HomeFrame';
import { EV_TYPES, EventDialog, matchFromEvent } from './EventDialog';
import { NewMatchDialog } from './matches/NewMatch';
import { usePlanActions } from './plan/actions';
import { TemplateChooser } from './plan/NewPlan';

const evType = (k: string) => EV_TYPES.find((t) => t[0] === k) ?? EV_TYPES[7];
const dFrom = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
};
const monday = (d: Date) => addDaysD(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -((d.getDay() + 6) % 7));

type View = 'month' | 'week' | 'day';
interface Item {
  id: string;
  title: string;
  /** Nombre corto para los cuadros del mes. */
  short: string;
  /** Tipo, para la lista de colores. */
  type: string;
  time: string;
  fg: string;
  bg: string;
  /** Color de la línea en la vista del día */
  line: string;
  /** Entrenamiento del horario que todavía no tiene sesión. */
  todo?: boolean;
  open: () => void;
  sub: string;
}

/** Calendario del club: eventos y sesiones planificadas de la categoría. */
export function CalendarScreen() {
  const { events, docs, category, myCats, staff, team } = useTeam();
  const [view, setView] = useState<View>('month');
  const [date, setDate] = useState(isoDate(new Date()));
  const [cat, setCat] = useState(category);
  const [edit, setEdit] = useState<ClubEvent | null>(null);
  const [plan, setPlan] = useState<ClubEvent | null>(null);
  const [tpl, setTpl] = useState<{ kind: DocKind; ym: string; w: number; d: number } | null>(null);
  const { openOrCreate } = usePlanActions();
  // Las sesiones y planes de juego que se ven son los de la categoría elegida arriba
  const mine = !cat || cat === category;
  useEffect(() => setCat(category), [category]);
  const d = dFrom(date);
  const today = isoDate(new Date());

  const newSession = (iso: string) => {
    const w = weekInfo(dFrom(iso));
    if (openOrCreate('session', w.ym, w.n, w.weekday) === 'tpl') setTpl({ kind: 'session', ym: w.ym, w: w.n, d: w.weekday });
  };

  const itemsOn = useMemo(() => {
    const sessions = docs.filter((p) => p.kind === 'session' && !p.trash && !p.tpl && p.date);
    // El plan de un amistoso ya se abre desde su evento; en un campeonato de varios días se ve cada partido
    const single = new Set(events.filter((e) => !e.endDate || e.endDate === e.date).map((e) => `${e.id}|${e.date}`));
    const games = docs.filter((p) => p.kind === 'match' && !p.trash && p.date && !single.has(`${p.gp?.eventId}|${p.date}`));
    return (iso: string): Item[] => {
      const ev = events
        .filter((e) => e.date <= iso && (e.endDate || e.date) >= iso && (!cat || !e.category || e.category === cat))
        .map((e) => {
          const t = evType(e.type);
          return {
            id: e.id,
            title: e.title,
            short: e.title,
            type: t[1],
            time: e.time,
            fg: t[2],
            bg: t[3],
            line: t[2],
            sub: `${t[1]} · ${e.category || 'Todo el club'}${e.time ? ` · ${e.time}${e.timeEnd ? `–${e.timeEnd}` : ''}` : ''}${e.place ? ` · ${e.place}` : ''}`,
            open: () => setEdit(e),
          };
        });
      const ss = mine ? sessions.filter((p) => p.date === iso) : [];
      const si = ss.map((p) => ({
        id: p.id,
        title: `Sesión · ${p.category}`,
        short: 'Sesión',
        type: 'Sesión',
        time: p.tStart,
        fg: 'var(--on-sec)',
        bg: 'var(--s-tec)',
        line: 'var(--s-tec)',
        sub: `Sesión planificada · ${p.name}${p.tStart ? ` · ${p.tStart}` : ''}${p.place ? ` · ${p.place}` : ''}`,
        open: () => navigate(`p/${p.id}`),
      }));
      const gi = (mine ? games.filter((p) => p.date === iso) : []).map((p) => ({
        id: p.id,
        title: p.name,
        short: p.name,
        type: 'Plan de juego',
        time: p.tStart,
        fg: '#ffffff',
        bg: 'var(--navy)',
        line: 'var(--navy)',
        sub: `Plan de juego · ${p.category}${p.tStart ? ` · ${p.tStart}` : ''}${p.gp?.place ? ` · ${p.gp.place}` : ''}`,
        open: () => navigate(`partidos/plan/${p.id}`),
      }));
      const slot = mine && !ss.length && iso >= today ? slotOn(team.schedule, category, iso) : null;
      const ti: Item[] = slot
        ? [
            {
              id: `h${iso}`,
              title: 'Entrenamiento sin planificar',
              short: '',
              type: 'Entrenamiento sin planificar',
              time: slot.from,
              fg: 'var(--text-2)',
              bg: 'var(--surface)',
              line: 'var(--border-strong)',
              todo: true,
              sub: `${category} · ${slotLabel(slot)} · Toca para crear la sesión`,
              open: () => newSession(iso),
            },
          ]
        : [];
      return [...si, ...ti, ...gi, ...ev].sort((a, b) => a.time.localeCompare(b.time));
    };
  }, [events, docs, cat, mine, category, team.schedule, today, openOrCreate]);

  const move = (n: number) => {
    const x = view === 'month' ? new Date(d.getFullYear(), d.getMonth() + n, 1) : addDaysD(d, view === 'week' ? 7 * n : n);
    setDate(isoDate(x));
  };
  const title =
    view === 'month'
      ? `${cap(MESES[d.getMonth()])} ${d.getFullYear()}`
      : view === 'week'
        ? (() => {
            const a = monday(d);
            const b = addDaysD(a, 6);
            return `${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)} ${b.getFullYear()}`;
          })()
        : `${DAYS7[(d.getDay() + 6) % 7]} ${d.getDate()} de ${MESES[d.getMonth()]}`;

  const chip = (it: Item) => {
    // En el mes del celular no cabe todo: el «vs» se esconde y la sesión con hora muestra solo la hora
    const vs = /^vs\.? /i.exec(it.short)?.[0] ?? '';
    return (
      <button key={it.id} type="button" className={`calev ${it.todo ? 'todo' : ''} ${it.type === 'Sesión' && it.time ? 'solo-hora' : ''}`} style={{ background: it.bg, color: it.fg }} title={it.sub} onClick={it.open}>
        {it.short && (
          <span className="evn">
            {vs && <span className="evvs">{vs}</span>}
            {it.short.slice(vs.length)}
          </span>
        )}{' '}
        {it.time && <small>{it.time}</small>}
      </button>
    );
  };

  // Solo se explican los colores que se están viendo
  const first = monday(view === 'month' ? new Date(d.getFullYear(), d.getMonth(), 1) : d);
  const shown = view === 'day' ? [] : Array.from({ length: view === 'month' ? 42 : 7 }, (_, i) => addDaysD(first, i)).filter((x) => view === 'week' || x.getMonth() === d.getMonth());
  const legend = [...new Map(shown.flatMap((x) => itemsOn(isoDate(x))).map((it) => [it.type, it])).values()];

  const canPlan = mine && Boolean(category);

  const newEvent = (iso: string) =>
    setEdit(blankEvent(iso, staff ? '' : category));

  return (
    <HomeFrame
      section="calendario"
      title="Calendario"
      actions={
        <Button variant="accent" onClick={() => newEvent(date)}>
          + Evento
        </Button>
      }
    >
      <div className="calbar">
        <div style={{ display: 'flex', gap: 4 }}>
          <Button aria-label="Anterior" onClick={() => move(-1)}>
            ‹
          </Button>
          <Button onClick={() => setDate(today)}>Hoy</Button>
          <Button aria-label="Siguiente" onClick={() => move(1)}>
            ›
          </Button>
        </div>
        <b className="caltit">{title}</b>
        <Segmented
          value={view}
          onChange={setView}
          label="Vista"
          options={[
            { value: 'month', label: 'Mes' },
            { value: 'week', label: 'Semana' },
            { value: 'day', label: 'Día' },
          ]}
        />
        <select className="input" style={{ width: 'auto' }} aria-label="Categoría" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Todas las categorías</option>
          {myCats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      {legend.length > 0 && (
        <div className="evlg">
          {legend.map((it) => (
            <span key={it.type}>
              <i style={{ background: it.bg, border: `1px ${it.todo ? 'dashed' : 'solid'} ${it.fg === '#ffffff' ? it.bg : it.fg}` }} />
              {it.type}
            </span>
          ))}
        </div>
      )}
      {view === 'month' && (
        <div className="calg month">
          {DAYS7.map((n) => (
            <b key={n}>{n.slice(0, 3)}</b>
          ))}
          {Array.from({ length: 42 }, (_, i) => addDaysD(monday(new Date(d.getFullYear(), d.getMonth(), 1)), i))
            .filter((x, i) => !(i >= 35 && x.getMonth() !== d.getMonth()))
            .map((x) => {
              const iso = isoDate(x);
              const items = itemsOn(iso);
              return (
                <div key={iso} className={`calc ${x.getMonth() !== d.getMonth() ? 'out' : ''} ${iso === today ? 'today' : ''}`}>
                  <button
                    type="button"
                    className="cald"
                    aria-label={`${DAYS7[(x.getDay() + 6) % 7]} ${x.getDate()} de ${MESES[x.getMonth()]}`}
                    onClick={() => {
                      setDate(iso);
                      setView('day');
                    }}
                  >
                    {x.getDate()}
                  </button>
                  {items.slice(0, 3).map(chip)}
                  {items.length > 3 && (
                    <button
                      type="button"
                      className="cald more"
                      onClick={() => {
                        setDate(iso);
                        setView('day');
                      }}
                    >
                      +{items.length - 3}
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      )}
      {view === 'week' && (
        <div className="calg week">
          {Array.from({ length: 7 }, (_, j) => addDaysD(monday(d), j)).map((x, j) => {
            const iso = isoDate(x);
            const items = itemsOn(iso);
            return (
              <div key={iso} className={`calc ${iso === today ? 'today' : ''}`}>
                <button
                  type="button"
                  className="cald"
                  onClick={() => {
                    setDate(iso);
                    setView('day');
                  }}
                >
                  {DAYS7[j].slice(0, 3)} {x.getDate()}
                </button>
                {items.map(chip)}
              </div>
            );
          })}
        </div>
      )}
      {view === 'day' && (
        <div className="stack" style={{ gap: 6 }}>
          {itemsOn(date).length ? (
            itemsOn(date).map((it) => (
              <button key={it.id} type="button" className="evrow" style={{ borderLeft: `4px solid ${it.line}` }} onClick={it.open}>
                <b>{it.title}</b>
                <span>{it.sub}</span>
              </button>
            ))
          ) : (
            <p className="hint">No hay nada este día.</p>
          )}
          <div className="calday">
            {canPlan && !docs.some((p) => p.kind === 'session' && !p.trash && !p.tpl && p.date === date) && (
              <Button variant="accent" onClick={() => newSession(date)}>
                + Sesión de {category}
              </Button>
            )}
            <Button onClick={() => newEvent(date)}>+ Evento</Button>
          </div>
        </div>
      )}
      {view !== 'day' && <p className="hint calhint">Toca un día para ver qué hay, o para crear una sesión o un evento.</p>}
      <EventDialog
        ev={edit}
        onClose={() => setEdit(null)}
        onPlan={(e) => {
          setEdit(null);
          setPlan(e);
        }}
      />
      <TemplateChooser target={tpl} onClose={() => setTpl(null)} />
      <NewMatchDialog open={Boolean(plan)} from={plan ? matchFromEvent(plan) : undefined} onClose={() => setPlan(null)} />
    </HomeFrame>
  );
}
