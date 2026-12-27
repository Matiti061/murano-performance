import { useEffect, useState } from 'react';
import { ClipboardList, Plus } from 'lucide-react';
import { useApp, useTeam } from '../data/store';
import { inUse, isoDate } from '../data/club';
import type { MatchInfo } from '../data/gameplan';
import type { ClubEvent, EventType } from '../data/types';
import { Modal } from '../components/Modal';
import { Button } from '../components/ui';
import { useFeedback } from '../components/feedback';
import { navigate } from '../lib/router';
import { uid } from '../lib/util';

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

/** Datos del partido que ya están en el evento. En un amistoso, el título suele traer al rival. */
export function matchFromEvent(e: ClubEvent): Partial<MatchInfo> {
  const today = isoDate(new Date());
  const last = e.endDate || e.date;
  const base = { eventId: e.id, date: today >= e.date && today <= last ? today : e.date, time: e.time, place: e.place };
  if (e.type === 'campeonato') return { ...base, event: e.title };
  const rival = e.title.replace(/^(partido\s+)?(amistoso)?\s*(vs\.?|contra|con|v\/s)?\s+/i, '').trim();
  return { ...base, rival: /^(partido|(partido\s+)?amistoso)$/i.test(rival) ? '' : rival, event: 'Amistoso' };
}

/** Crear, ver o editar un evento del calendario. */
export function EventDialog({ ev, onClose, onPlan, onSaved }: { ev: ClubEvent | null; onClose: () => void; onPlan?: (e: ClubEvent) => void; onSaved?: (e: ClubEvent) => void }) {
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
    const e = { ...v, id: v.id || uid(), title: v.title.trim(), ownerUid: v.ownerUid ?? account?.uid };
    save('events', e);
    onClose();
    onSaved?.(e);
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
            <Button icon={Plus} onClick={() => onPlan?.(ev)}>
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
