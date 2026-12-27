import { useEffect, useMemo, useState } from 'react';
import { useApp, useTeam } from '../data/store';
import { addDaysD, cap, DAYS7, inUse, isoDate, MESES } from '../data/club';
import type { ClubEvent, EventType } from '../data/types';
import { Modal } from '../components/Modal';
import { Button, Segmented } from '../components/ui';
import { useFeedback } from '../components/feedback';
import { navigate } from '../lib/router';
import { uid } from '../lib/util';
import { HomeFrame } from './HomeFrame';
import type { MatchInfo } from '../data/gameplan';
import { NewMatchDialog } from './matches/NewMatch';
import { ClipboardList, Plus } from 'lucide-react';

export const EV_TYPES: [EventType, string, string, string][] = [
  ['entrenamiento', 'Entrenamiento', '#27500a', '#dcead4'],
  ['campeonato', 'Campeonato', '#791f1f', '#f7c1c1'],
  ['amistoso', 'Partido amistoso', '#0c447c', '#cfe3f7'],
  ['concentracion', 'Concentración', '#633806', '#fae0c2'],
  ['evaluacion', 'Evaluación', '#712b13', '#f5c4b3'],
  ['reunion', 'Reunión técnica', '#3c3489', '#e1dcf5'],
  ['clinica', 'Clínica deportiva', '#085041', '#cdeee2'],
  ['club', 'Fecha del club', '#0b1f3a', '#d7deea'],
];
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
    setEdit({ id: '', title: '', type: 'entrenamiento', category: staff ? '' : category, date: iso, endDate: '', time: '', timeEnd: '', place: '', notes: '', updatedAt: 0 });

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

/** Datos del partido que ya están en el evento. En un amistoso, el título suele traer al rival. */
function matchFromEvent(e: ClubEvent): Partial<MatchInfo> {
  const today = isoDate(new Date());
  const last = e.endDate || e.date;
  const base = { eventId: e.id, date: today >= e.date && today <= last ? today : e.date, time: e.time, place: e.place };
  if (e.type === 'campeonato') return { ...base, event: e.title };
  const rival = e.title.replace(/^(partido\s+)?(amistoso)?\s*(vs\.?|contra|con|v\/s)?\s+/i, '').trim();
  return { ...base, rival: /^(partido|(partido\s+)?amistoso)$/i.test(rival) ? '' : rival, event: 'Amistoso' };
}

function EventDialog({ ev, onClose, onPlan }: { ev: ClubEvent | null; onClose: () => void; onPlan: (e: ClubEvent) => void }) {
  const { save, remove, myCats, staff, docs, category } = useTeam();
  const { account } = useApp();
  const { confirm } = useFeedback();
  const [v, setV] = useState<ClubEvent | null>(ev);
  const [err, setErr] = useState('');
  useEffect(() => {
    setV(ev);
    setErr('');
  }, [ev]);
  if (!v || !ev) return null;
  const can = !ev.id || !ev.ownerUid || ev.ownerUid === account?.uid || staff;
  const set = (p: Partial<ClubEvent>) => setV((x) => (x ? { ...x, ...p } : x));
  const plans = docs.filter((p) => !p.trash && !p.tpl && inUse(p)).slice(0, 200);
  // Los planes son de la categoría activa: solo se ofrecen si el evento es de ella o de todo el club
  const isMatch = ev.id && (ev.type === 'amistoso' || ev.type === 'campeonato') && (!ev.category || ev.category === category);
  const games = isMatch ? docs.filter((p) => p.kind === 'match' && !p.trash && p.gp?.eventId === ev.id).sort((a, b) => a.date.localeCompare(b.date)) : [];
  const ok = () => {
    if (!v.title.trim()) return setErr('Escribe un título.');
    if (!v.date) return setErr('Elige la fecha.');
    if (v.endDate && v.endDate < v.date) return setErr('La fecha final no puede ser antes de la inicial.');
    if (!v.category && !staff) return setErr('Elige una categoría.');
    save('events', { ...v, id: v.id || uid(), title: v.title.trim(), ownerUid: v.ownerUid ?? account?.uid });
    onClose();
  };
  return (
    <Modal
      open={Boolean(ev)}
      onClose={onClose}
      title={ev.id ? 'Evento' : 'Nuevo evento'}
      guard="auto"
      footer={
        <>
          <Button onClick={onClose}>Cerrar</Button>
          {v.planId && plans.some((p) => p.id === v.planId) && (
            <Button
              onClick={() => {
                onClose();
                navigate(`p/${v.planId}`);
              }}
            >
              Abrir planificación
            </Button>
          )}
          {ev.id && can && (
            <Button
              variant="danger"
              onClick={async () => {
                if (await confirm({ title: 'Eliminar evento', text: `«${ev.title}» se borra del calendario.`, confirmLabel: 'Eliminar', danger: true })) {
                  remove('events', ev.id);
                  onClose();
                }
              }}
            >
              Eliminar
            </Button>
          )}
          {can && (
            <Button variant="accent" onClick={ok}>
              Guardar
            </Button>
          )}
        </>
      }
    >
      {isMatch && (
        <div className="dbtns evplan">
          {games.map((p) => (
            <Button
              key={p.id}
              variant="accent"
              icon={ClipboardList}
              onClick={() => {
                onClose();
                navigate(`partidos/plan/${p.id}`);
              }}
            >
              Plan de juego {p.name}
            </Button>
          ))}
          {(ev.type === 'campeonato' || !games.length) && (
            <Button icon={Plus} onClick={() => onPlan(ev)}>
              Crear plan de juego
            </Button>
          )}
        </div>
      )}
      <fieldset disabled={!can} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="exrow">
          <label className="fld" style={{ gridColumn: '1 / -1' }}>
            Título
            <input value={v.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <label className="fld">
            Tipo
            <select value={v.type} onChange={(e) => set({ type: e.target.value as EventType })}>
              {EV_TYPES.map((t) => (
                <option key={t[0]} value={t[0]}>
                  {t[1]}
                </option>
              ))}
            </select>
          </label>
          <label className="fld">
            Categoría
            <select value={v.category} onChange={(e) => set({ category: e.target.value })}>
              {staff && <option value="">Todo el club</option>}
              {myCats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="fld">
            Fecha
            <input type="date" value={v.date} onChange={(e) => set({ date: e.target.value })} />
          </label>
          <label className="fld">
            Hasta (opcional)
            <input type="date" value={v.endDate} onChange={(e) => set({ endDate: e.target.value })} />
          </label>
          <label className="fld">
            Hora inicio
            <input type="time" value={v.time} onChange={(e) => set({ time: e.target.value })} />
          </label>
          <label className="fld">
            Hora fin
            <input type="time" value={v.timeEnd} onChange={(e) => set({ timeEnd: e.target.value })} />
          </label>
          <label className="fld">
            Lugar
            <input value={v.place} maxLength={120} onChange={(e) => set({ place: e.target.value })} />
          </label>
          <label className="fld">
            Planificación enlazada
            <select value={v.planId ?? ''} onChange={(e) => set({ planId: e.target.value || undefined })}>
              <option value="">Sin planificación enlazada</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || 'Sin nombre'}
                </option>
              ))}
            </select>
          </label>
          <label className="fld" style={{ gridColumn: '1 / -1' }}>
            Notas
            <textarea rows={3} maxLength={1000} value={v.notes} onChange={(e) => set({ notes: e.target.value })} />
          </label>
        </div>
      </fieldset>
      {err && (
        <p className="form-error" role="alert">
          {err}
        </p>
      )}
    </Modal>
  );
}
