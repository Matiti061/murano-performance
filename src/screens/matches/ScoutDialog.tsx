import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, FileUp, Trash2 } from 'lucide-react';
import type { GamePlan } from '../../data/types';
import { useTeam } from '../../data/store';
import { decodeDvw, parseDvw, type DvData, type Side } from '../../data/dvw';
import { numLabel, ROT_ORDER } from '../../data/gameplan';
import { applyScouting, rivalFilled, scoutRival, zoneName } from '../../data/scouting';
import { Button, Switch } from '../../components/ui';
import { Modal } from '../../components/Modal';
import { useFeedback } from '../../components/feedback';
import { plural, uid } from '../../lib/util';
import { dvDateISO, fmtDate, sideOf } from '../stats/Stats';
import type { GpProps } from './common';

interface Source {
  id: string;
  dv: DvData;
  side: Side | null;
}
const MAX_FILES = 8;
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** Cuál de los dos equipos es el rival, si el nombre lo deja claro. */
function guess(dv: DvData, rival: string): Side | null {
  const r = norm(rival);
  if (r.length < 3) return null;
  const hit = dv.teams.map((t) => norm(t.name) === r || norm(t.name).includes(r) || (norm(t.name).length > 2 && r.includes(norm(t.name))));
  return hit[0] === hit[1] ? null : hit[0] ? 0 : 1;
}
const sameMatch = (a: DvData, b: DvData) => a.date === b.date && a.scout.length === b.scout.length && a.teams.every((t, i) => t.name === b.teams[i].name);

/** Aviso con el botón, arriba de las rotaciones y de los atacantes. */
export function ScoutFill({ gp, set }: Omit<GpProps, 'ro'>) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mp-scout">
      <span>¿Tienes la estadística de un partido del rival? La app llena esta parte por ti.</span>
      <Button icon={BarChart3} onClick={() => setOpen(true)}>
        Llenar con estadística
      </Button>
      <ScoutDialog open={open} onClose={() => setOpen(false)} gp={gp} set={set} />
    </div>
  );
}

function ScoutDialog({ open, onClose, gp, set }: { open: boolean; onClose: () => void; gp: GamePlan; set: GpProps['set'] }) {
  const { matches } = useTeam();
  const { toast } = useFeedback();
  const [list, setList] = useState<Source[]>([]);
  const [replace, setReplace] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setList([]);
    setReplace(false);
  }, [open]);

  const add = (more: Source[]) => {
    const next = [...list];
    for (const s of more) if (!next.some((x) => sameMatch(x.dv, s.dv))) next.push(s);
    if (next.length < list.length + more.length) toast('Ese partido ya está en la lista.', 'info');
    if (next.length > MAX_FILES) toast(`Máximo ${MAX_FILES} partidos.`, 'info');
    setList(next.slice(0, MAX_FILES));
  };
  const read = async (files: File[]) => {
    const good: Source[] = [];
    const bad: string[] = [];
    for (const f of files) {
      try {
        const dv = parseDvw(decodeDvw(await f.arrayBuffer()));
        good.push({ id: uid(6), dv, side: guess(dv, gp.rival) });
      } catch {
        bad.push(f.name);
      }
    }
    if (good.length) add(good);
    if (bad.length) toast(`No se pudo leer ${bad.join(', ')}. Tiene que ser un .dvw exportado desde DataVolley.`, 'error');
  };
  const saved = useMemo(() => [...matches].sort((a, b) => (b.date || '').localeCompare(a.date || '')).filter((m) => !list.some((x) => sameMatch(x.dv, m.dv))), [matches, list]);

  const ready = list.length > 0 && list.every((x) => x.side !== null);
  const s = useMemo(() => (ready ? scoutRival(list.map((x) => ({ dv: x.dv, side: x.side! }))) : null), [list, ready]);
  const rots = s ? ROT_ORDER.filter((z) => s.rot[z]?.sets.length).length : 0;
  const apply = () => {
    if (!s) return;
    const before = gp;
    set((g) => applyScouting(g, s, replace));
    onClose();
    toast('Listo. Revisa lo que se llenó y cámbialo si viste otra cosa.', 'success', { label: 'Deshacer', run: () => set(() => before) });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Llenar con estadística del rival"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="accent" onClick={apply} disabled={!s?.attacks}>
            Llenar el plan
          </Button>
        </>
      }
    >
      <p className="hint">Usa archivos .dvw de partidos del rival, contra ustedes o contra otro equipo. Con dos o tres partidos el resultado es más confiable. Los archivos solo se leen: no se guardan en Estadística.</p>
      <div className="mp-src">
        {list.map((x) => (
          <div key={x.id}>
            <label className="fld">
              <span>
                {x.dv.teams[0].name} vs {x.dv.teams[1].name} · {fmtDate(dvDateISO(x.dv.date))}
              </span>
              <select value={x.side ?? ''} onChange={(e) => setList((l) => l.map((y) => (y.id === x.id ? { ...y, side: e.target.value === '' ? null : (Number(e.target.value) as Side) } : y)))}>
                <option value="">¿Cuál es el rival?</option>
                <option value={0}>El rival es {x.dv.teams[0].name}</option>
                <option value={1}>El rival es {x.dv.teams[1].name}</option>
              </select>
            </label>
            <button type="button" className="icon-btn" aria-label={`Quitar ${x.dv.teams[0].name} vs ${x.dv.teams[1].name}`} title="Quitar" onClick={() => setList((l) => l.filter((y) => y.id !== x.id))}>
              <Trash2 size={18} aria-hidden />
            </button>
          </div>
        ))}
      </div>
      <div className="dbtns">
        <Button icon={FileUp} onClick={() => fileRef.current?.click()}>
          {list.length ? 'Agregar otro archivo' : 'Elegir archivo .dvw'}
        </Button>
        {saved.length > 0 && (
          <select
            className="input mp-saved"
            aria-label="Usar un partido de Estadística"
            value=""
            onChange={(e) => {
              const m = saved.find((x) => x.id === e.target.value);
              const ours = m ? sideOf(m) : null;
              if (m) add([{ id: uid(6), dv: m.dv, side: ours === null ? guess(m.dv, gp.rival) : ours === 0 ? 1 : 0 }]);
            }}
          >
            <option value="">Usar un partido de Estadística</option>
            {saved.map((m) => (
              <option key={m.id} value={m.id}>
                {fmtDate(m.date)} · {m.dv.teams[0].name} vs {m.dv.teams[1].name}
              </option>
            ))}
          </select>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".dvw,.DVW,text/plain"
          multiple
          hidden
          onChange={(e) => {
            const f = [...(e.target.files ?? [])];
            e.target.value = '';
            if (f.length) void read(f);
          }}
        />
      </div>

      {s && (
        <div className="notice mp-found" role="status">
          {s.attacks ? (
            <>
              <b>
                Encontré {plural(s.attacks, 'ataque', 'ataques')} en {plural(s.matches, 'partido', 'partidos')}
              </b>
              <ul>
                {s.rv && <li>Sus titulares: {s.rv.filter(Boolean).map(numLabel).join(', ')}{s.libero && `, líbero ${numLabel(s.libero)}`}</li>}
                {!s.auto && <li>No juega con un solo armador: se llenan los atacantes y las rotaciones quedan a mano.</li>}
                {s.auto && !s.rv && <li>No trae quiénes estaban en cancha: los números de las rotaciones van a mano. Si es un partido importado antes, elige su archivo .dvw.</li>}
                {s.auto && <li>Por dónde arma: {rots ? `${rots} de 6 rotaciones con datos suficientes` : 'faltan datos por rotación'}</li>}
                {s.worst && s.best && (
                  <li>
                    Sacar a {numLabel(s.worst.num)} (recibe bien {s.worst.good} de {s.worst.tot}) y evitar a {numLabel(s.best.num)} ({s.best.good} de {s.best.tot})
                  </li>
                )}
                {s.att.length > 0 && <li>Atacantes: {s.att.map((a) => `${numLabel(a.num)} por ${zoneName(a.zone).toLowerCase()}`).join(', ')}</li>}
                {s.cones && <li>Un archivo anota las direcciones en conos: esas no se dibujan.</li>}
              </ul>
              {s.attacks < 60 && <p>Son pocos datos: tómalos como una pista, no como una costumbre del rival.</p>}
            </>
          ) : (
            <b>Este archivo no tiene ataques anotados de ese equipo.</b>
          )}
        </div>
      )}
      {s && s.attacks > 0 && rivalFilled(gp) && (
        <>
          <Switch checked={replace} onChange={setReplace} label="Reemplazar lo que ya escribí del rival" />
          <p className="hint">{replace ? 'Se cambian rotaciones, costumbres y los atacantes que se repitan.' : 'Solo se llena lo que está vacío.'}</p>
        </>
      )}
    </Modal>
  );
}
