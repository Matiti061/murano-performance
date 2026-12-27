import { useEffect, useMemo, useState } from 'react';
import { useApp, useTeam } from '../../data/store';
import { gpOf, newMatchPlan, type MatchInfo } from '../../data/gameplan';
import { Button } from '../../components/ui';
import { Modal } from '../../components/Modal';
import { navigate } from '../../lib/router';
import { todayISO } from '../../lib/util';
import { fmtDate } from '../stats/Stats';

const blank = (): MatchInfo => ({ rival: '', date: todayISO(), time: '', place: '', event: '' });

/** Datos del partido para empezar su plan de juego. `from` llega desde un evento del calendario. */
export function NewMatchDialog({ open, from, onClose }: { open: boolean; from?: Partial<MatchInfo>; onClose: () => void }) {
  const { docs, category, me, save } = useTeam();
  const { account } = useApp();
  const [v, setV] = useState<MatchInfo>(blank);
  const [copy, setCopy] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setV({ ...blank(), ...from });
    setCopy('');
    setErr('');
    // Solo al abrir: lo que se escribe después no se pisa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const prev = useMemo(() => docs.filter((p) => p.kind === 'match' && !p.trash).sort((a, b) => b.date.localeCompare(a.date)), [docs]);
  const set = (p: Partial<MatchInfo>) => setV((x) => ({ ...x, ...p }));

  const ok = () => {
    if (!v.rival.trim()) return setErr('Escribe el nombre del rival.');
    if (!v.date) return setErr('Elige la fecha del partido.');
    const p = newMatchPlan(category, v, prev.find((x) => x.id === copy));
    p.createdBy = account?.uid;
    p.coach = me.name || account?.name || '';
    save('docs', p);
    onClose();
    navigate(`partidos/plan/${p.id}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nuevo plan de juego"
      guard="auto"
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="accent" onClick={ok}>
            Crear en {category}
          </Button>
        </>
      }
    >
      <div className="exrow">
        <label className="fld evwide">
          Rival
          <input autoFocus value={v.rival} maxLength={80} placeholder="Nombre del equipo" onChange={(e) => set({ rival: e.target.value })} />
        </label>
        <label className="fld">
          Fecha
          <input type="date" value={v.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label className="fld">
          Hora
          <input type="time" value={v.time} onChange={(e) => set({ time: e.target.value })} />
        </label>
        <label className="fld">
          Lugar
          <input value={v.place} maxLength={120} onChange={(e) => set({ place: e.target.value })} />
        </label>
        <label className="fld">
          Campeonato (opcional)
          <input value={v.event} maxLength={120} onChange={(e) => set({ event: e.target.value })} />
        </label>
        {prev.length > 0 && (
          <label className="fld evwide">
            Partir desde
            <select
              value={copy}
              onChange={(e) => {
                setCopy(e.target.value);
                const src = prev.find((x) => x.id === e.target.value);
                if (src && !v.rival.trim()) set({ rival: gpOf(src).rival });
              }}
            >
              <option value="">Un plan en blanco</option>
              {prev.map((p) => (
                <option key={p.id} value={p.id}>
                  Copia de {p.name} · {fmtDate(p.date)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {err && (
        <p className="form-error" role="alert">
          {err}
        </p>
      )}
    </Modal>
  );
}
