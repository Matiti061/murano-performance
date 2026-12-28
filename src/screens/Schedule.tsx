import { useEffect, useState } from 'react';
import { ChevronRight, ClipboardPaste, Plus, Trash2 } from 'lucide-react';
import { useApp, useTeam } from '../data/store';
import { DAYS7 } from '../data/club';
import { emptySchedule, parseSchedule, slotsOf } from '../data/schedule';
import type { ClubSchedule, Team, TrainSlot } from '../data/types';
import { Button, IconButton, PageHeader, Section } from '../components/ui';
import { Modal } from '../components/Modal';
import { useFeedback } from '../components/feedback';
import { useEditableDoc } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import { errorKey } from '../lib/errors';
import { navigate } from '../lib/router';
import { plural } from '../lib/util';

const shortDate = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' });

/** «Del 4 ene 2027 al 26 feb 2027» */
const period = (s: ClubSchedule) =>
  s.from && s.to ? `Del ${shortDate(s.from)} al ${shortDate(s.to)}` : s.from ? `Desde el ${shortDate(s.from)}` : s.to ? `Hasta el ${shortDate(s.to)}` : 'Sin fechas: rige siempre';

/** Resumen del horario en Ajustes. */
export function ScheduleSection() {
  const { team, role } = useTeam();
  const canAdmin = role === 'owner' || role === 'admin';
  const slots = (team.schedule?.slots ?? []).filter((x) => team.categories.includes(x.cat));
  return (
    <Section title="Horario de entrenamientos">
      <div className="stack">
        {team.schedule && slots.length > 0 ? (
          <p>
            <strong>{team.schedule.name || 'Horario del club'}</strong>
            <br />
            <span className="muted small">
              {plural(new Set(slots.map((x) => x.cat)).size, 'categoría', 'categorías')} · {plural(slots.length, 'entrenamiento', 'entrenamientos')} por semana ·{' '}
              {period(team.schedule)}
            </span>
          </p>
        ) : (
          <p className="muted small">Con el horario cargado, cada sesión nueva parte con su hora y su cancha, y el calendario muestra los entrenamientos sin planificar.</p>
        )}
        <div className="row-actions">
          <Button onClick={() => navigate('ajustes/horario')}>{canAdmin ? (slots.length ? 'Ver y cambiar el horario' : 'Cargar el horario') : 'Ver el horario'}</Button>
        </div>
      </div>
    </Section>
  );
}

/** Horario de entrenamientos del club: lo ven todos y lo cambia el supervisor. */
export function ScheduleScreen() {
  const { team, role } = useTeam();
  const { backend } = useApp();
  const { t } = useI18n();
  const { toast } = useFeedback();
  const canAdmin = role === 'owner' || role === 'admin';
  const [cat, setCat] = useState('');
  const [paste, setPaste] = useState(false);
  const { draft, update } = useEditableDoc<Team>(team, (d) => backend!.updateTeam(d.id, { schedule: d.schedule ?? emptySchedule() }).catch((e) => toast(t(errorKey(e)), 'error')));
  const s = draft?.schedule ?? emptySchedule();
  const set = (patch: Partial<ClubSchedule>) => update((d) => ({ ...d, schedule: { ...(d.schedule ?? emptySchedule()), ...patch } }));

  return (
    <div className="page">
      <PageHeader
        title="Horario"
        back="ajustes"
        actions={
          canAdmin && (
            <Button icon={ClipboardPaste} variant={s.slots.length ? 'secondary' : 'accent'} onClick={() => setPaste(true)}>
              Pegar horario
            </Button>
          )
        }
      />
      <p className="hint secnote">Cada sesión nueva parte con la hora y la cancha de su día, y el calendario muestra los entrenamientos sin planificar.</p>
      {canAdmin ? (
        <div className="dcard schd">
          <label className="fld">
            Nombre
            <input value={s.name} maxLength={60} placeholder="Ej.: Horario de verano" onChange={(e) => set({ name: e.target.value })} />
          </label>
          <label className="fld">
            Desde
            <input type="date" value={s.from} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label className="fld">
            Hasta
            <input type="date" value={s.to} onChange={(e) => set({ to: e.target.value })} />
          </label>
          <p className={s.from && s.to && s.to < s.from ? 'mwarn' : 'hint'}>
            {s.from && s.to && s.to < s.from
              ? 'La fecha de término es anterior a la de inicio: el horario no se va a usar.'
              : s.from || s.to
                ? 'Fuera de esas fechas, las sesiones nuevas no toman esta hora.'
                : 'Sin fechas, el horario rige siempre.'}
          </p>
        </div>
      ) : (
        <p>
          <b>{s.name || 'Horario del club'}</b> · {period(s)}
        </p>
      )}
      <h2 className="hsec">Categorías</h2>
      <div className="plist">
        {team.categories.map((c) => {
          const own = slotsOf(s, c);
          const text = own.map((x) => `${DAYS7[x.day].slice(0, 3)} ${x.from}`).join(' · ') || 'Sin horario';
          return (
            <div key={c} className={`prow plain ${own.length ? '' : 'dim'}`}>
              <button type="button" className="prow-go" onClick={() => setCat(c)}>
                <span className="prow-txt">
                  <b>{c}</b>
                  <small>{text}</small>
                </span>
                <ChevronRight size={18} className="prow-chev" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
      <SlotsDialog
        cat={cat}
        slots={slotsOf(s, cat)}
        readOnly={!canAdmin}
        onClose={() => setCat('')}
        onSave={(own) => {
          set({ slots: [...s.slots.filter((x) => x.cat !== cat), ...own] });
          setCat('');
        }}
      />
      <PasteDialog
        open={paste}
        replace={s.slots.length > 0}
        categories={team.categories}
        onClose={() => setPaste(false)}
        onLoad={(slots) => {
          set({ slots });
          setPaste(false);
          toast(`${plural(slots.length, 'entrenamiento cargado', 'entrenamientos cargados')}`, 'success');
        }}
      />
    </div>
  );
}

/** Días y horas de una categoría. */
function SlotsDialog({ cat, slots, readOnly, onClose, onSave }: { cat: string; slots: TrainSlot[]; readOnly: boolean; onClose: () => void; onSave: (s: TrainSlot[]) => void }) {
  const [list, setList] = useState<TrainSlot[]>(slots);
  const [error, setError] = useState('');
  // Cada vez que se abre parte de lo guardado
  useEffect(() => {
    setList(slots);
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat]);
  const upd = (i: number, patch: Partial<TrainSlot>) => {
    setError('');
    setList((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  };
  // Un día nuevo parte igual que el último, en el día siguiente
  const add = () =>
    setList((l) => {
      const last = l[l.length - 1];
      return [...l, last ? { ...last, day: Math.min(6, last.day + 1) } : { cat, day: 0, from: '', to: '', place: '' }];
    });
  const save = () => {
    const bad = list.find((x) => !x.from || (x.to && x.to <= x.from));
    if (bad) return setError(bad.from ? `Revisa el ${DAYS7[bad.day].toLowerCase()}: termina antes de empezar.` : `Falta la hora de inicio del ${DAYS7[bad.day].toLowerCase()}.`);
    onSave(list.map((x) => ({ ...x, place: x.place.trim() })));
  };
  if (readOnly)
    return (
      <Modal open={Boolean(cat)} onClose={onClose} title={cat} size="sm">
        <ul className="slotro">
          {slots.length ? (
            slots.map((x) => (
              <li key={`${x.day}${x.from}`}>
                <b>{DAYS7[x.day]}</b> {x.to ? `${x.from} a ${x.to}` : x.from}
                {x.place && ` · ${x.place}`}
              </li>
            ))
          ) : (
            <li>Esta categoría no tiene horario.</li>
          )}
        </ul>
      </Modal>
    );
  return (
    <Modal
      open={Boolean(cat)}
      onClose={onClose}
      title={cat}
      guard="auto"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="accent" onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      {!list.length && <p className="hint">Agrega los días en que entrena esta categoría.</p>}
      {list.map((x, i) => (
        <fieldset key={i} className="slot">
          <legend className="sr-only">Entrenamiento {i + 1}</legend>
          <label className="fld">
            Día
            <select value={x.day} onChange={(e) => upd(i, { day: +e.target.value })}>
              {DAYS7.map((d, n) => (
                <option key={d} value={n}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="fld">
            Cancha
            <input value={x.place} maxLength={60} placeholder="Ej.: Cancha 1" onChange={(e) => upd(i, { place: e.target.value })} />
          </label>
          <label className="fld">
            Desde
            <input type="time" value={x.from} onChange={(e) => upd(i, { from: e.target.value })} />
          </label>
          <label className="fld">
            Hasta
            <input type="time" value={x.to} onChange={(e) => upd(i, { to: e.target.value })} />
          </label>
          <IconButton icon={Trash2} label={`Quitar el ${DAYS7[x.day].toLowerCase()}`} onClick={() => setList((l) => l.filter((_, j) => j !== i))} />
        </fieldset>
      ))}
      <Button icon={Plus} onClick={add}>
        Agregar día
      </Button>
      {error && (
        <p className="mwarn" role="alert" style={{ marginTop: 12 }} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
          {error}
        </p>
      )}
    </Modal>
  );
}

/** Cargar el horario completo desde un texto, con vista previa de lo que se entendió. */
function PasteDialog({ open, replace, categories, onClose, onLoad }: { open: boolean; replace: boolean; categories: string[]; onClose: () => void; onLoad: (s: TrainSlot[]) => void }) {
  const [text, setText] = useState('');
  useEffect(() => {
    if (open) setText('');
  }, [open]);
  const r = parseSchedule(text, categories);
  const cats = new Set(r.slots.map((x) => x.cat)).size;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pegar horario"
      guard={text.trim() !== ''}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="accent" disabled={!r.slots.length} onClick={() => onLoad(r.slots)}>
            {replace ? 'Reemplazar el horario' : 'Cargar horario'}
          </Button>
        </>
      }
    >
      <p className="hint">Escribe un entrenamiento por línea, con el día como título. Por ejemplo:</p>
      <pre className="slotex">{'LUNES\n16:00 a 17:15 · U13 Mixto · Cancha 2\n17:15 a 18:45 · U15 Mixto · Cancha 2'}</pre>
      <label className="fld">
        Horario
        <textarea rows={9} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {text.trim() && (
        <div className="slotres" role="status">
          <p>
            <b>{r.slots.length ? `Se reconocieron ${plural(r.slots.length, 'entrenamiento', 'entrenamientos')} de ${plural(cats, 'categoría', 'categorías')}.` : 'Todavía no se reconoce ningún entrenamiento.'}</b>
          </p>
          {r.unknown.length > 0 && <p>No son categorías del club y quedan fuera: {r.unknown.map(([n, k]) => `${n} (${plural(k, 'línea', 'líneas')})`).join(', ')}. Si quieres incluirlas, agrégalas primero en Ajustes.</p>}
          {r.bad.length > 0 && (
            <p>
              No se entendió: {r.bad.slice(0, 4).map((x) => `«${x}»`).join(', ')}
              {r.bad.length > 4 && ` y ${r.bad.length - 4} más`}.
            </p>
          )}
          {replace && r.slots.length > 0 && <p>Reemplaza el horario que hay ahora. Las sesiones ya creadas no cambian.</p>}
        </div>
      )}
    </Modal>
  );
}
