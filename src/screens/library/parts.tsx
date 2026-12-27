import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../../components/Modal';
import { Button, Segmented } from '../../components/ui';
import { Board } from '../../components/Board';
import { CourtThumb } from '../../components/Court';
import { PlayCourt } from '../../components/PlayCourt';
import { useFeedback } from '../../components/feedback';
import { useApp, useTeam } from '../../data/store';
import { blankExercise, DEFAULT_CATEGORIES, fitsCategory, LIB_BASE, LIB_FUND, LIB_INT, LIB_LVL } from '../../data/club';
import { DRAW_KEY } from '../../data/draw';
import { forBlock, searchExercises } from '../../data/libSearch';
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
  const fit = list.filter((x) => {
    if (f.fund && x.fundamento !== f.fund) return false;
    if (f.lvl && x.level !== f.lvl) return false;
    if (!fitsCategory(x.cats, f.cat)) return false;
    if (f.mine && (x.base || x.ownerUid !== myUid)) return false;
    return true;
  });
  return searchExercises(fit, f.q);
}

/** Buscador y filtros. `compact` deja solo el buscador, o el buscador y el fundamento. */
export function LibBar({ f, set, compact }: { f: LibFilter; set: (f: LibFilter) => void; compact?: 'search' | 'fund' }) {
  const { team } = useTeam();
  return (
    <div className="libbar">
      <input type="search" placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio" value={f.q} onChange={(e) => set({ ...f, q: e.target.value })} />
      {compact !== 'search' && (
        <select aria-label="Fundamento" value={f.fund} onChange={(e) => set({ ...f, fund: e.target.value })}>
          <option value="">Todos los fundamentos</option>
          {LIB_FUND.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      )}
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
    </div>
  );
}

const PAGE = 24;

/**
 * Lista compacta: dibujo pequeño, nombre y datos en una línea. Al tocar se abre la ficha.
 * Con `onPick`, cada ejercicio trae además su botón para insertarlo.
 */
export function ExList({ list, onOpen, onPick }: { list: Exercise[]; onOpen: (x: Exercise) => void; onPick?: (x: Exercise) => void }) {
  const [max, setMax] = useState(PAGE);
  const left = list.length - max;
  return (
    <>
      <ul className="exl">
        {list.slice(0, max).map((x) => (
          <li key={x.id}>
            <button type="button" className="exr" onClick={() => onOpen(x)}>
              <span className="exr-pic" aria-hidden>
                {x.drawing?.shapes.length ? <CourtThumb drawing={x.drawing} label="" /> : null}
              </span>
              <span className="exr-txt">
                <b>{x.name || 'Sin nombre'}</b>
                <small>{[x.fundamento, x.level, x.minutes ? `${x.minutes} min` : ''].filter(Boolean).join(' · ')}</small>
                {playOf(x) ? <em>▶ Con jugada animada</em> : !x.base && <em>De {x.author || 'tu club'}</em>}
              </span>
            </button>
            {onPick && (
              <Button variant="accent" aria-label={`Insertar ${x.name}`} onClick={() => onPick(x)}>
                Insertar
              </Button>
            )}
          </li>
        ))}
      </ul>
      {left > 0 && (
        <Button block onClick={() => setMax((m) => m + PAGE * 2)}>
          Ver más ({left})
        </Button>
      )}
    </>
  );
}

/** Ficha: el dibujo al lado del objetivo y las consignas; abajo, el detalle. */
function ExerciseCard({ x }: { x: Exercise }) {
  const play = playOf(x);
  const [show, setShow] = useState<'side' | 'big' | 'play'>('side');
  const has = Boolean(x.drawing?.shapes.length);
  const lead = Boolean(x.objective || x.cues);
  const facts = (
    [
      ['Participantes', x.players],
      ['Volumen', x.volume],
      ['Intensidad', x.intensity],
      ['Materiales', x.materials],
      ['Categorías', x.cats || 'Todas'],
    ] as [string, string][]
  ).filter(([, v]) => v);
  const part = (l: string, v?: string) =>
    v ? (
      <section key={l}>
        <h3>{l}</h3>
        <p className="prewrap">{v}</p>
      </section>
    ) : null;
  const how = part('Cómo se hace', x.desc);

  return (
    <div className={`exf ${has ? `has-pic is-${show}` : ''}`}>
      {has && (
        <div className="exf-pic">
          {play && show === 'play' ? (
            <PlayCourt play={play} label={`Jugada de ${x.name}`} onClose={() => setShow('side')} />
          ) : (
            <>
              <div className="exthumb">
                <CourtThumb drawing={x.drawing} label={`Dibujo de ${x.name}`} />
              </div>
              {play && (
                <Button variant="accent" block onClick={() => setShow('play')}>
                  ▶ Ver jugada
                </Button>
              )}
              <Button className="exf-zoom" block onClick={() => setShow(show === 'big' ? 'side' : 'big')}>
                {show === 'big' ? 'Achicar dibujo' : 'Ampliar dibujo'}
              </Button>
            </>
          )}
        </div>
      )}
      <div className="exf-lead">
        {part('Objetivo', x.objective)}
        {x.cues && (
          <section className="exf-cues">
            <h3>Consignas</h3>
            <p className="prewrap">{x.cues}</p>
          </section>
        )}
        {!lead && how}
      </div>
      <div className="exf-more">
        {lead && how}
        {part('Variantes', x.variants)}
        {part('Progresiones', x.progressions)}
        <dl className="exf-facts">
          {facts.map(([l, v]) => (
            <div key={l}>
              <dt>{l}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {x.link && (
          <a className="link" href={x.link} target="_blank" rel="noopener noreferrer">
            Abrir imagen o video
          </a>
        )}
        {x.base && has && (
          <details className="exf-key">
            <summary>Qué significa el dibujo</summary>
            <p>{DRAW_KEY}</p>
          </details>
        )}
      </div>
    </div>
  );
}

/** Ficha completa de un ejercicio. */
export function ExerciseView({ x, onClose, footer }: { x: Exercise | null; onClose: () => void; footer?: React.ReactNode }) {
  if (!x) return null;
  return (
    <Modal open={Boolean(x)} onClose={onClose} title={x.name} size="lg" footer={footer ?? <Button onClick={onClose}>Cerrar</Button>}>
      <p className="exa">
        {[x.fundamento, x.level, x.minutes ? `${x.minutes} min` : '', x.base ? 'Base del club' : `De ${x.author || 'tu club'}`].filter(Boolean).join(' · ')}
      </p>
      <ExerciseCard key={x.id} x={x} />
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
        guard={JSON.stringify(x) !== JSON.stringify(draft)}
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

/**
 * Elegir un ejercicio de la biblioteca para insertarlo en una sesión.
 * Parte con los del bloque (`funds`) y para la categoría; se puede abrir a toda la biblioteca.
 */
export function LibraryPicker({ block, funds, category, onPick, onClose }: { block: string; funds: string[]; category: string; onPick: (x: Exercise) => void; onClose: () => void }) {
  const all = useLibrary();
  const [f, setF] = useState(emptyFilter);
  const [view, setView] = useState<Exercise | null>(null);
  const [fit, setFit] = useState(Boolean(category));
  const found = filterLib(all, { ...f, cat: fit ? category : '' });
  const own = f.q.trim() ? found.filter((x) => funds.includes(x.fundamento)) : forBlock(found, funds);
  const [scope, setScope] = useState<'block' | 'all'>(funds.length ? 'block' : 'all');
  const list = scope === 'block' ? own : found;
  return (
    <>
      <Modal open={!view} onClose={onClose} title={`Ejercicios · ${block}`} size="lg" footer={<Button onClick={onClose}>Cerrar</Button>}>
        <div className="libpick">
          <LibBar f={f} set={setF} compact={scope === 'block' ? 'search' : 'fund'} />
          {funds.length > 0 && (
            <Segmented
              label="Qué ejercicios ver"
              value={scope}
              onChange={(v) => {
                setScope(v);
                if (v === 'block') setF({ ...f, fund: '' });
              }}
              options={[
                { value: 'block', label: `Para este bloque (${own.length})` },
                { value: 'all', label: `Todos (${found.length})` },
              ]}
            />
          )}
          {category && (
            <label className="ckone">
              <input type="checkbox" checked={fit} onChange={(e) => setFit(e.target.checked)} /> Solo recomendados para {category}
            </label>
          )}
        </div>
        {list.length ? (
          <ExList key={`${scope}|${f.q}|${f.fund}|${fit}`} list={list} onOpen={setView} onPick={onPick} />
        ) : scope === 'block' && found.length ? (
          <div className="stack">
            <p className="hint">No hay para este bloque, pero sí en el resto de la biblioteca.</p>
            <Button onClick={() => setScope('all')}>Ver {found.length === 1 ? 'el que hay' : `los ${found.length}`}</Button>
          </div>
        ) : (
          <p className="hint">No hay ejercicios con esa búsqueda.</p>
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
