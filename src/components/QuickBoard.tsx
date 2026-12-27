import { useMemo, useState } from 'react';
import { FolderOpen, RotateCw, Save, Send, Trash2, Users } from 'lucide-react';
import { Board, type BoardApi } from './Board';
import { CourtThumb } from './Court';
import { useFeedback } from './feedback';
import { Modal } from './Modal';
import { Button, IconButton, Segmented, TextField } from './ui';
import { useTeam } from '../data/store';
import { cleanDrawing } from '../data/backup';
import type { Drawing, Player, Shape } from '../data/types';
import { boardImage } from '../lib/courtImage';
import { useI18n } from '../lib/i18n';
import { FORMATIONS, NUMBER_SIX, placeFormation, POSITION_SIX, rotate, sixOnCourt, type Slot } from '../lib/lineup';
import { saveFile } from '../lib/saveFile';
import { debounce, uid } from '../lib/util';
import { playerWords } from '../data/club';

type Mode = 'num' | 'pos' | 'team';
/** Qué muestran las fichas; `ids` son las titulares, de zona 1 a zona 6. */
interface Setup {
  mode: Mode;
  ids: string[];
}
interface Play {
  id: string;
  name: string;
  drawing: Drawing;
}

const MAX_PLAYS = 30;
const GRID = [4, 3, 2, 5, 6, 1];

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

/** false si el celular no deja guardar (sin espacio). */
function write(key: string, value: unknown): boolean {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function loadSetup(key: string): Setup {
  const v = read(key) as Partial<Setup> | null;
  const ids = Array.isArray(v?.ids) ? v.ids : [];
  return {
    mode: v?.mode === 'pos' || v?.mode === 'team' ? v.mode : 'num',
    ids: Array.from({ length: 6 }, (_, i) => (typeof ids[i] === 'string' ? ids[i] : '')),
  };
}

function loadPlays(key: string): Play[] {
  const v = read(key);
  if (!Array.isArray(v)) return [];
  return v.flatMap((p: Partial<Play> | null) => {
    const drawing = cleanDrawing(p?.drawing);
    return p && drawing && typeof p.id === 'string' && typeof p.name === 'string' ? [{ id: p.id, name: p.name, drawing }] : [];
  });
}

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();

function toSix(setup: Setup, players: Player[]): Slot[] {
  if (setup.mode === 'num') return NUMBER_SIX;
  if (setup.mode === 'pos') return POSITION_SIX;
  return setup.ids.map((id) => {
    const p = players.find((x) => x.id === id);
    if (!p) return { label: '?' };
    return { label: p.number !== undefined ? String(p.number) : initials(p.name), setter: p.position === 'S' };
  });
}

/** Dónde quedó quien arma (o la jugadora 1), para no perderse al rotar. */
function rotationHint(shapes: Shape[]): string | undefined {
  const six = sixOnCourt(shapes);
  if (!six) return undefined;
  const setters = six.filter((s) => s.set);
  if (setters.length === 1) return `Armador/a en zona ${setters[0].z}. Arrastra las fichas para ajustar.`;
  const one = setters.length ? undefined : six.find((s) => s.label === '1' && s.z0 === 1);
  return one ? `La ficha 1 está en zona ${one.z}. Arrastra las fichas para ajustar.` : undefined;
}

/**
 * Pizarra para explicar en el entrenamiento o el partido, sin crear un ejercicio.
 * Todo queda solo en este dispositivo y funciona sin conexión.
 */
export function QuickBoard({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { team, category } = useTeam();
  const key = `mv.board.${team.id}`;
  const [initial] = useState(() => cleanDrawing(read(key)));
  const autosave = useMemo(() => debounce((d: Drawing) => void write(key, d.shapes.length ? d : undefined), 250), [key]);
  const [sheet, setSheet] = useState<'team' | 'plays' | null>(null);
  const [current, setCurrent] = useState<string | null>(null);

  return (
    <Board
      open
      initial={initial}
      title={t('board.quick')}
      onChange={autosave}
      onClose={(d) => {
        autosave.flush();
        write(key, d);
        onClose();
      }}
      quickHint={rotationHint}
      quick={(api) => (
        <>
          <Button size="sm" icon={Users} onClick={() => setSheet('team')}>
            Armar
          </Button>
          <Button
            size="sm"
            icon={RotateCw}
            title="Avanzar una rotación"
            onClick={() => {
              const next = rotate(api.shapes);
              if (next) api.replace(next);
              else setSheet('team'); // sin las seis en cancha no hay qué rotar
            }}
          >
            Rotar
          </Button>
          <Button size="sm" icon={FolderOpen} onClick={() => setSheet('plays')}>
            Jugadas
          </Button>
          {sheet === 'team' && <TeamSheet api={api} storeKey={`mv.lineup.${team.id}.${category}`} onPlaced={() => setCurrent(null)} onClose={() => setSheet(null)} />}
          {sheet === 'plays' && (
            <PlaysSheet api={api} storeKey={`mv.plays.${team.id}`} club={team.name} current={current} onCurrent={setCurrent} onClose={() => setSheet(null)} />
          )}
        </>
      )}
    />
  );
}

function TeamSheet({ api, storeKey, onPlaced, onClose }: { api: BoardApi; storeKey: string; onPlaced: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const { players, category } = useTeam();
  const [setup, setSetup] = useState(() => loadSetup(storeKey));
  const [changed, setChanged] = useState(false);
  const active = useMemo(
    () => players.filter((p) => p.active).sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name)),
    [players],
  );
  const update = (next: Setup) => {
    setSetup(next);
    setChanged(true);
    write(storeKey, next);
  };
  // Si la jugadora ya estaba en otra zona, se intercambian
  const pick = (zone: number, id: string) => {
    const ids = [...setup.ids];
    const other = id ? ids.indexOf(id) : -1;
    if (other >= 0) ids[other] = ids[zone - 1];
    ids[zone - 1] = id;
    update({ ...setup, ids });
  };
  const place = (formation: string) => {
    api.replace(placeFormation(api.view, formation, toSix(setup, active), api.shapes, changed));
    onPlaced(); // es otro dibujo: que no se guarde sobre la jugada abierta
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Armar equipos" size="sm">
      <div className="stack">
        <div className="field">
          <span className="field-label">Qué muestran las fichas</span>
          <Segmented
            label="Qué muestran las fichas"
            value={setup.mode}
            onChange={(mode) => update({ ...setup, mode })}
            options={[
              { value: 'num', label: 'Números' },
              { value: 'pos', label: 'Puestos' },
              { value: 'team', label: 'Mi equipo' },
            ]}
          />
          {setup.mode === 'pos' && <div className="field-hint">A: armador/a · P: punta · C: central · O: opuesto/a</div>}
        </div>
        {setup.mode === 'team' &&
          (active.length ? (
            <div className="field">
              <span className="field-label">Quién parte en cada zona · {category}</span>
              <div className="six-net" aria-hidden>
                Red
              </div>
              <div className="six-grid">
                {GRID.map((z) => (
                  <label key={z}>
                    <span>Zona {z}</span>
                    <select className="input input-sm" value={active.some((p) => p.id === setup.ids[z - 1]) ? setup.ids[z - 1] : ''} onChange={(e) => pick(z, e.target.value)}>
                      <option value="">Elegir</option>
                      {active.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.number !== undefined ? `${p.number} · ` : ''}
                          {p.name}
                          {p.position !== 'NA' ? ` (${t(`pos.${p.position}`)})` : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <p className="hint">Todavía no hay {playerWords(category).many} en {category || 'esta categoría'}. Agrega el plantel en Más → Plantel y aparecerá aquí.</p>
          ))}
        <div className="field">
          <span className="field-label">Toca una formación para ponerla en la cancha</span>
          <div className="form-grid">
            {FORMATIONS.map((f) => (
              <button key={f.id} type="button" onClick={() => place(f.id)}>
                <b>{f.name}</b>
                <span>{f.hint}</span>
              </button>
            ))}
          </div>
          <div className="field-hint">Reemplaza el dibujo actual. Puedes recuperarlo con Deshacer.</div>
        </div>
      </div>
    </Modal>
  );
}

function PlaysSheet({
  api,
  storeKey,
  club,
  current,
  onCurrent,
  onClose,
}: {
  api: BoardApi;
  storeKey: string;
  club: string;
  /** Jugada abierta: al guardar con el mismo nombre se actualiza. */
  current: string | null;
  onCurrent: (id: string | null) => void;
  onClose: () => void;
}) {
  const { toast, confirm } = useFeedback();
  const [plays, setPlays] = useState(() => loadPlays(storeKey));
  const [name, setName] = useState(() => plays.find((p) => p.id === current)?.name ?? '');
  const [busy, setBusy] = useState(false);
  const empty = !api.shapes.length;
  const same = plays.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());

  const store = (next: Play[]) => {
    if (!write(storeKey, next.length ? next : undefined)) {
      toast('No queda espacio en este dispositivo para guardar.', 'error');
      return false;
    }
    setPlays(next);
    return true;
  };

  const save = async () => {
    const play: Play = { id: same?.id ?? uid(), name: name.trim(), drawing: { view: api.view, shapes: api.shapes } };
    if (!play.name) return;
    if (!same && plays.length >= MAX_PLAYS) {
      toast(`Puedes guardar hasta ${MAX_PLAYS} jugadas. Borra alguna para seguir.`, 'error');
      return;
    }
    if (same && !(await confirm({ title: `¿Reemplazar «${same.name}»?`, text: 'Se guardará lo que está ahora en la pizarra.', confirmLabel: 'Reemplazar' }))) return;
    if (!store(same ? plays.map((p) => (p.id === same.id ? play : p)) : [...plays, play])) return;
    onCurrent(play.id);
    toast(same ? 'Jugada actualizada' : 'Jugada guardada');
  };

  const remove = async (p: Play) => {
    if (!(await confirm({ title: `¿Borrar «${p.name}»?`, text: 'No se puede recuperar.', confirmLabel: 'Borrar', danger: true }))) return;
    store(plays.filter((x) => x.id !== p.id));
    if (p.id === current) onCurrent(null);
  };

  const send = async () => {
    setBusy(true);
    try {
      const title = name.trim() || 'Pizarra';
      const blob = await boardImage({ view: api.view, shapes: api.shapes }, title, club);
      const touch = window.matchMedia('(pointer: coarse)').matches;
      if ((await saveFile(blob, title, 'png', touch)) === 'saved') toast('Imagen descargada');
    } catch {
      toast('No se pudo crear la imagen.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Jugadas" size="sm">
      <div className="stack">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <TextField label="Lo que está en la pizarra" value={name} onChange={setName} placeholder="Nombre, ej.: Saque a zona 5" maxLength={40} />
          <div className="play-actions">
            <Button type="submit" variant="accent" icon={Save} disabled={empty || !name.trim()}>
              {same ? 'Actualizar' : 'Guardar'}
            </Button>
            <Button icon={Send} onClick={send} disabled={empty || busy}>
              Enviar imagen
            </Button>
          </div>
        </form>
        <div className="field">
          <span className="field-label">Guardadas en este dispositivo</span>
          {plays.length ? (
            <ul className="plays">
              {plays.map((p) => (
                <li key={p.id} className={p.id === current ? 'is-active' : ''}>
                  <button
                    type="button"
                    onClick={() => {
                      api.replace(p.drawing.shapes, p.drawing.view);
                      onCurrent(p.id);
                      onClose();
                    }}
                  >
                    <CourtThumb drawing={p.drawing} label="" />
                    <b>{p.name}</b>
                  </button>
                  <IconButton icon={Trash2} label={`Borrar ${p.name}`} onClick={() => remove(p)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">Prepara tus jugadas antes del partido, guárdalas con un nombre y ábrelas desde aquí con un toque.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
