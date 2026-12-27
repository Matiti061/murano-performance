import { useEffect, useMemo, useState } from 'react';
import { useTeam } from '../data/store';
import { addDaysD, blankEvent, cap, DAYS7, isoDate, MESES } from '../data/club';
import type { ClubEvent } from '../data/types';
import { Button, Segmented } from '../components/ui';
import { navigate } from '../lib/router';
import { HomeFrame } from './HomeFrame';
import { EV_TYPES, EventDialog, matchFromEvent } from './EventDialog';
import { NewMatchDialog } from './matches/NewMatch';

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
  time: string;
  fg: string;
  bg: string;
  open: () => void;
  sub: string;
}

/** Calendario del club: eventos y sesiones planificadas de la categoría. */
export function CalendarScreen() {
  const { events, docs, category, myCats, staff } = useTeam();
  const [view, setView] = useState<View>('month');
  const [date, setDate] = useState(isoDate(new Date()));
  const [cat, setCat] = useState(category);
  const [edit, setEdit] = useState<ClubEvent | null>(null);
  const [plan, setPlan] = useState<ClubEvent | null>(null);
  useEffect(() => setCat(category), [category]);
  const d = dFrom(date);
  const today = isoDate(new Date());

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
            time: e.time,
            fg: t[2],
            bg: t[3],
            sub: `${t[1]} · ${e.category || 'Todo el club'}${e.time ? ` · ${e.time}${e.timeEnd ? `–${e.timeEnd}` : ''}` : ''}${e.place ? ` · ${e.place}` : ''}`,
            open: () => setEdit(e),
          };
        });
      const ss = cat === category ? sessions.filter((p) => p.date === iso) : [];
      const si = ss.map((p) => ({
        id: p.id,
        title: `Sesión · ${p.category}`,
        time: p.tStart,
        fg: '#ffffff',
        bg: 'var(--accent)',
        sub: `Sesión planificada · ${p.name}${p.tStart ? ` · ${p.tStart}` : ''}`,
        open: () => navigate(`p/${p.id}`),
      }));
      const gi = (cat === category ? games.filter((p) => p.date === iso) : []).map((p) => ({
        id: p.id,
        title: p.name,
        time: p.tStart,
        fg: '#ffffff',
        bg: 'var(--navy)',
        sub: `Plan de juego · ${p.category}${p.tStart ? ` · ${p.tStart}` : ''}${p.gp?.place ? ` · ${p.gp.place}` : ''}`,
        open: () => navigate(`partidos/plan/${p.id}`),
      }));
      return [...si, ...gi, ...ev].sort((a, b) => a.time.localeCompare(b.time));
    };
  }, [events, docs, cat, category]);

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

  const chip = (it: Item) => (
    <button key={it.id} type="button" className="calev" style={{ background: it.bg, color: it.fg }} title={it.sub} onClick={it.open}>
      {it.time ? `${it.time} ` : ''}
      {it.title}
    </button>
  );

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
        <select className="input" style={{ width: 'auto', minHeight: 38 }} aria-label="Categoría" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Todas las categorías</option>
          {myCats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="evlg">
        <span>
          <i style={{ background: 'var(--accent)' }} />
          Sesión planificada
        </span>
        <span>
          <i style={{ background: 'var(--navy)' }} />
          Plan de juego
        </span>
        {EV_TYPES.map((t) => (
          <span key={t[0]}>
            <i style={{ background: t[3], border: `1px solid ${t[2]}` }} />
            {t[1]}
          </span>
        ))}
      </div>
      {view === 'month' && (
        <div className="calg">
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
                      className="cald"
                      onClick={() => {
                        setDate(iso);
                        setView('day');
                      }}
                    >
                      +{items.length - 3} más
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      )}
      {view === 'week' && (
        <div className="calg">
          {Array.from({ length: 7 }, (_, j) => addDaysD(monday(d), j)).map((x, j) => {
            const iso = isoDate(x);
            const items = itemsOn(iso);
            return (
              <div key={iso} className={`calc ${iso === today ? 'today' : ''}`} style={{ minHeight: 140 }}>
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
                {items.length ? items.map(chip) : <small className="hint">—</small>}
              </div>
            );
          })}
        </div>
      )}
      {view === 'day' && (
        <div className="stack" style={{ gap: 6 }}>
          {itemsOn(date).length ? (
            itemsOn(date).map((it) => (
              <button key={it.id} type="button" className="evrow" style={{ borderLeft: `4px solid ${it.bg === 'var(--accent)' ? 'var(--accent)' : it.fg}` }} onClick={it.open}>
                <b>{it.title}</b>
                <span>{it.sub}</span>
              </button>
            ))
          ) : (
            <p className="hint">No hay eventos este día.</p>
          )}
        </div>
      )}
      <EventDialog
        ev={edit}
        onClose={() => setEdit(null)}
        onPlan={(e) => {
          setEdit(null);
          setPlan(e);
        }}
      />
      <NewMatchDialog open={Boolean(plan)} from={plan ? matchFromEvent(plan) : undefined} onClose={() => setPlan(null)} />
    </HomeFrame>
  );
}
