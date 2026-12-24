import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui';
import { Board } from '../../components/Board';
import { CourtThumb } from '../../components/Court';
import { PlayCourt } from '../../components/PlayCourt';
import { useFeedback } from '../../components/feedback';
import { useApp, useTeam } from '../../data/store';
import { blankExercise, DEFAULT_CATEGORIES, fitsCategory, LIB_BASE, LIB_FUND, LIB_INT, LIB_LVL } from '../../data/club';
import { DRAW_KEY } from '../../data/draw';
import { isMini } from '../../data/mini';
import { playOf } from '../../data/plays';
import type { Exercise } from '../../data/types';
import { uid } from '../../lib/util';

export interface LibFilter {
  q: string;
  fund: string;
  cat: string;
  lvl: string;
  mine: boolean;
}
export const emptyFilter = (): LibFilter => ({ q: '', fund: '', cat: '', lvl: '', mine: false });

/** Completa campos que faltan (ejercicios guardados con versiones anteriores). */
export function normExercise(x: Exercise): Exercise {
  const old = x as Exercise & { description?: string };
  return { ...blankExercise(), ...x, desc: typeof x.desc === 'string' ? x.desc : (old.description ?? ''), name: x.name ?? '' };
}

/** Ejercicios del club + los base, ordenados (los propios primero). */
export function useLibrary() {
  const { exercises } = useTeam();
  return useMemo(() => [...[...exercises].map(normExercise).sort((a, b) => b.updatedAt - a.updatedAt), ...LIB_BASE], [exercises]);
}

export function filterLib(list: Exercise[], f: LibFilter, myUid?: string) {
  const q = f.q.toLowerCase().trim();
  return list.filter((x) => {
    if (f.fund && x.fundamento !== f.fund) return false;
    if (f.lvl && x.level !== f.lvl) return false;
    if (!fitsCategory(x.cats, f.cat)) return false;
    if (f.mine && (x.base || x.ownerUid !== myUid)) return false;
    if (q && !`${x.name} ${x.objective} ${x.desc} ${x.fundamento} ${x.author} ${x.materials}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function LibBar({ f, set, extra, compact }: { f: LibFilter; set: (f: LibFilter) => void; extra?: React.ReactNode; compact?: boolean }) {
  const { team } = useTeam();
  return (
    <div className="libbar">
      <input type="search" placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio" value={f.q} onChange={(e) => set({ ...f, q: e.target.value })} />
      <select aria-label="Fundamento" value={f.fund} onChange={(e) => set({ ...f, fund: e.target.value })}>
        <option value="">Todos los fundamentos</option>
        {LIB_FUND.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      {!compact && (
        <>
          <select aria-label="Categoría" value={f.cat} onChange={(e) => set({ ...f, cat: e.target.value })}>
            <option value="">Toda categoría</option>
            {(team.categories.length ? team.categories : DEFAULT_CATEGORIES).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select aria-label="Nivel" value={f.lvl} onChange={(e) => set({ ...f, lvl: e.target.value })}>
            <option value="">Cualquier nivel</option>
            {LIB_LVL.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <label className="ckone">
            <input type="checkbox" checked={f.mine} onChange={(e) => set({ ...f, mine: e.target.checked })} /> Solo los míos
          </label>
        </>
      )}
      {extra}
    </div>
  );
}

export function ExCard({ x, actions }: { x: Exercise; actions: React.ReactNode }) {
  const tags = [x.fundamento, x.level, x.minutes ? `${x.minutes} min` : '', x.players, x.intensity ? `Intensidad ${x.intensity.toLowerCase()}` : ''].filter(Boolean);
  return (
    <article className="exc">
      <div className="exh">
        <b>{x.name || 'Sin nombre'}</b>
        {x.base && <span className="chip base">Base del club</span>}
      </div>
      {x.drawing?.shapes.length ? (
        <div className="exthumb">
          <CourtThumb drawing={x.drawing} label={`Dibujo de ${x.name}`} />
        </div>
      ) : null}
      <p className="exo">{x.objective || x.desc.slice(0, 120)}</p>
      <div className="chips">
        {tags.map((t) => (
          <span key={t} className="chip">
            {t}
          </span>
        ))}
        {playOf(x) && <span className="chip base">▶ Jugada animada</span>}
      </div>
      <p className="exa">Autor: {x.author || '—'}</p>
      <div className="exb">{actions}</div>
    </article>
  );
}

/** Dibujo del ejercicio y, si la tiene, su jugada animada. */
function ExerciseDrawing({ x }: { x: Exercise }) {
  const play = playOf(x);
  const [on, setOn] = useState(false);
  return (
    <div style={{ margin: '10px 0', maxWidth: 420 }}>
      {play && on ? (
        <PlayCourt play={play} label={`Jugada de ${x.name}`} onClose={() => setOn(false)} />
      ) : (
        <>
          <div className="exthumb">
            <CourtThumb drawing={x.drawing} label={`Dibujo de ${x.name}`} />
          </div>
          {play && (
            <Button variant="accent" onClick={() => setOn(true)} style={{ marginTop: 10 }}>
              ▶ Ver jugada
            </Button>
          )}
        </>
      )}
    </div>
  );
}

/** Ficha completa de un ejercicio. */
export function ExerciseView({ x, onClose, footer }: { x: Exercise | null; onClose: () => void; footer?: React.ReactNode }) {
  if (!x) return null;
  const row = (l: string, v?: string | number) =>
    v ? (
      <tr key={l}>
        <th>{l}</th>
        <td className="prewrap">{v}</td>
      </tr>
    ) : null;
  return (
    <Modal open={Boolean(x)} onClose={onClose} title={x.name} size="lg" footer={footer ?? <Button onClick={onClose}>Cerrar</Button>}>
      <p className="exa">
        {x.fundamento}
        {x.base ? ' · Base del club' : ` · Autor: ${x.author || '—'}`}
      </p>
      {x.drawing?.shapes.length ? (
        <ExerciseDrawing key={x.id} x={x} />
      ) : null}
      {x.base && x.drawing && <p className="hint">{DRAW_KEY}</p>}
      <table className="ktab" style={{ marginTop: 8 }}>
        <tbody>
          {row('Objetivo', x.objective)}
          {row('Descripción', x.desc)}
          {row('Categorías recomendadas', x.cats || 'Todas')}
          {row('Nivel', x.level)}
          {row('Participantes', x.players)}
          {row('Materiales', x.materials)}
          {row('Duración', x.minutes ? `${x.minutes} min` : '')}
          {row('Volumen / repeticiones', x.volume)}
          {row('Intensidad', x.intensity)}
          {row('Variantes', x.variants)}
          {row('Progresiones', x.progressions)}
          {row('Consignas técnicas', x.cues)}
        </tbody>
      </table>
      {x.link && (
        <p style={{ marginTop: 10 }}>
          <a className="link" href={x.link} target="_blank" rel="noopener noreferrer">
            Abrir imagen o video
          </a>
        </p>
      )}
    </Modal>
  );
}

/** Crear o editar un ejercicio de la biblioteca del club. */
export function ExerciseDialog({ draft, onClose, onSaved }: { draft: Exercise | null; onClose: () => void; onSaved?: (x: Exercise) => void }) {
  const { save, team } = useTeam();
  const { account } = useApp();
  const { toast } = useFeedback();
  const [x, setX] = useState<Exercise | null>(draft);
  const [board, setBoard] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    setX(draft);
    setErr('');
  }, [draft]);
  if (!x) return null;
  const set = (patch: Partial<Exercise>) => setX((cur) => (cur ? { ...cur, ...patch } : cur));
  const cats = x.cats.split(/\s*,\s*/).filter(Boolean);
  const isNew = !draft || draft.base || !draft.updatedAt;

  const ok = () => {
    if (!x.name.trim()) return setErr('Escribe el nombre del ejercicio.');
    if (!x.fundamento) return setErr('Elige la categoría del ejercicio.');
    if (x.link && !/^https?:\/\//i.test(x.link)) return setErr('El enlace debe comenzar con http:// o https://');
    const out: Exercise = { ...x, id: x.base ? uid() : x.id, base: undefined, name: x.name.trim(), ownerUid: x.ownerUid ?? account?.uid };
    save('exercises', out);
    toast('Ejercicio guardado en la biblioteca', 'success');
    onSaved?.(out);
    onClose();
  };

  return (
    <>
      <Modal
        open={Boolean(draft) && !board}
        onClose={onClose}
        title={isNew ? 'Ejercicio de la biblioteca' : 'Editar ejercicio'}
        size="lg"
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button variant="accent" onClick={ok}>
              Guardar en la biblioteca
            </Button>
          </>
        }
      >
        <p className="hint">Lo verán y podrán duplicarlo todos los entrenadores del club.</p>
        <div className="stack" style={{ marginTop: 10 }}>
          <label className="fld">
            Nombre *
            <input value={x.name} placeholder="Ej. Recepción en W" onChange={(e) => set({ name: e.target.value })} />
          </label>
          <div className="exrow">
            <label className="fld">
              Categoría del ejercicio *
              <select value={x.fundamento} onChange={(e) => set({ fundamento: e.target.value })}>
                <option value="">Elegir…</option>
                {LIB_FUND.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
            <label className="fld">
              Nivel de dificultad
              <select value={x.level} onChange={(e) => set({ level: e.target.value })}>
                <option value="">—</option>
                {LIB_LVL.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
            <label className="fld">
              Intensidad
              <select value={x.intensity} onChange={(e) => set({ intensity: e.target.value })}>
                <option value="">—</option>
                {LIB_INT.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="fld">
            Objetivo
            <textarea rows={2} value={x.objective} onChange={(e) => set({ objective: e.target.value })} />
          </label>
          <label className="fld">
            Descripción
            <textarea rows={3} value={x.desc} onChange={(e) => set({ desc: e.target.value })} />
          </label>
          <div>
            <p style={{ margin: '4px 0' }}>
              <b>Categorías recomendadas</b> <small className="muted">(sin marcar = todas)</small>
            </p>
            <div className="ckgrid">
              {team.categories.map((c) => (
                <label key={c}>
                  <input
                    type="checkbox"
                    checked={cats.includes(c)}
                    onChange={(e) => set({ cats: (e.target.checked ? [...cats, c] : cats.filter((y) => y !== c)).join(', ') })}
                  />
                  {c}
                </label>
              ))}
            </div>
          </div>
          <div className="exrow">
            <label className="fld">
              Duración (min)
              <input type="number" min={1} max={300} value={x.minutes ?? ''} onChange={(e) => set({ minutes: e.target.value ? Number(e.target.value) : undefined })} />
            </label>
            <label className="fld">
              Participantes
              <input value={x.players} placeholder="Ej. 6 a 12" onChange={(e) => set({ players: e.target.value })} />
            </label>
            <label className="fld">
              Volumen o repeticiones
              <input value={x.volume} placeholder="Ej. 3 series de 10" onChange={(e) => set({ volume: e.target.value })} />
            </label>
          </div>
          <label className="fld">
            Materiales
            <input value={x.materials} placeholder="Balones, conos…" onChange={(e) => set({ materials: e.target.value })} />
          </label>
          <label className="fld">
            Variantes
            <textarea rows={2} value={x.variants} onChange={(e) => set({ variants: e.target.value })} />
          </label>
          <label className="fld">
            Progresiones
            <textarea rows={2} value={x.progressions} onChange={(e) => set({ progressions: e.target.value })} />
          </label>
          <label className="fld">
            Consignas técnicas
            <textarea rows={2} value={x.cues} onChange={(e) => set({ cues: e.target.value })} />
          </label>
          <label className="fld">
            Enlace a imagen o video (opcional)
            <input type="url" value={x.link} placeholder="https://…" onChange={(e) => set({ link: e.target.value })} />
          </label>
          <div>
            <p style={{ margin: '4px 0' }}>
              <b>Dibujo táctico</b>
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              {x.drawing?.shapes.length ? (
                <div className="exthumb" style={{ width: 200 }}>
                  <CourtThumb drawing={x.drawing} label="Dibujo del ejercicio" />
                </div>
              ) : (
                <span className="hint">Sin dibujo</span>
              )}
              <Button onClick={() => setBoard(true)}>{x.drawing?.shapes.length ? 'Editar dibujo' : 'Dibujar en la pizarra'}</Button>
            </div>
          </div>
          {err && (
            <p className="form-error" role="alert">
              {err}
            </p>
          )}
        </div>
      </Modal>
      <Board
        open={board}
        initial={x.drawing}
        title={x.name || 'Dibujo del ejercicio'}
        onClose={(d) => {
          set({ drawing: d && d.shapes.length ? d : undefined });
          setBoard(false);
        }}
      />
    </>
  );
}

/** Elegir un ejercicio de la biblioteca para insertarlo en una sesión. */
export function LibraryPicker({ open, title, category, onPick, onClose }: { open: boolean; title: string; category: string; onPick: (x: Exercise) => void; onClose: () => void }) {
  const all = useLibrary();
  const [f, setF] = useState(emptyFilter);
  const [view, setView] = useState<Exercise | null>(null);
  // En Minivóley parte mostrando solo lo recomendado para esa edad
  const [fit, setFit] = useState(isMini(category));
  const list = filterLib(all, { ...f, cat: fit ? category : '' });
  return (
    <>
      <Modal open={open && !view} onClose={onClose} title="Ejercicios de la biblioteca" size="lg" footer={<Button onClick={onClose}>Cerrar</Button>}>
        <p className="hint">{title} Se agrega al texto del bloque, copia el dibujo y completa la duración si está vacía.</p>
        <div style={{ marginTop: 10 }}>
          <LibBar
            f={f}
            set={setF}
            compact
            extra={
              <label className="ckone">
                <input type="checkbox" checked={fit} onChange={(e) => setFit(e.target.checked)} /> Solo recomendados para {category}
              </label>
            }
          />
        </div>
        {!list.length ? (
          <p className="hint">No hay ejercicios con esos filtros.</p>
        ) : (
          <div className="exg">
            {list.map((x) => (
              <ExCard
                key={x.id}
                x={x}
                actions={
                  <>
                    <Button size="sm" onClick={() => setView(x)}>
                      Ver
                    </Button>
                    <Button size="sm" variant="accent" onClick={() => onPick(x)}>
                      Insertar
                    </Button>
                  </>
                }
              />
            ))}
          </div>
        )}
      </Modal>
      <ExerciseView
        x={view}
        onClose={() => setView(null)}
        footer={
          <>
            <Button onClick={() => setView(null)}>Volver</Button>
            <Button
              variant="accent"
              onClick={() => {
                const x = view;
                setView(null);
                if (x) onPick(x);
              }}
            >
              Insertar en la sesión
            </Button>
          </>
        }
      />
    </>
  );
}

export { blankExercise };
