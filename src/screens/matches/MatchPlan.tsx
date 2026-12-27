import { useCallback, useMemo, useState } from 'react';
import { ArrowLeft, BarChart3, FileDown, MonitorSmartphone, Trash2, UserCheck } from 'lucide-react';
import { useApp, useTeam } from '../../data/store';
import { gpOf, GP_SECTIONS, MARKS, matchName, ROT_ORDER, rotationFilled, rotationOf, toTrain } from '../../data/gameplan';
import type { GamePlan, GpMark, PlanDoc } from '../../data/types';
import { Button, Spinner } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { downloadMatch } from '../../lib/downloadPlan';
import { useEditableDoc } from '../../lib/hooks';
import { useI18n } from '../../lib/i18n';
import { navigate } from '../../lib/router';
import { NotFound } from '../NotFound';
import { AuthorNote, EditorsDialog } from '../plan/Permissions';
import { fmtDate } from '../stats/Stats';
import { Attackers } from './Attackers';
import { Area, linkedMatch, resultOf, scoutResult, type GpProps } from './common';
import { CourtMode } from './CourtMode';
import { Rotations } from './Rotations';
import { ScoutFill } from './ScoutDialog';
import { playerWords } from '../../data/club';

type Tab = 'ficha' | 'rotaciones' | 'atacantes' | 'evaluacion';
const TABS: [Tab, string][] = [
  ['ficha', 'Ficha'],
  ['rotaciones', 'Rotaciones'],
  ['atacantes', 'Atacantes'],
  ['evaluacion', 'Evaluación'],
];

/** Plan de juego de un partido: antes, durante y después. */
export function MatchPlan({ id, tab }: { id: string; tab?: string }) {
  const { docs, loaded, save } = useTeam();
  const doc = docs.find((p) => p.id === id && p.kind === 'match');
  const saveDoc = useCallback((d: PlanDoc) => save('docs', d), [save]);
  const { draft, update } = useEditableDoc(doc, saveDoc, 500);
  if (!doc && !loaded) return <Spinner />;
  if (!doc || !draft) return <NotFound />;
  if (tab === 'cancha') return <CourtMode doc={draft} />;
  return <Body key={doc.id} doc={draft} update={update} tab={TABS.find((t) => t[0] === tab)?.[0] ?? 'ficha'} />;
}

function Body({ doc, update, tab }: { doc: PlanDoc; update: (fn: (d: PlanDoc) => PlanDoc) => void; tab: Tab }) {
  const { save, team, players, matches, canEdit, canRemove, isMine } = useTeam();
  const { backend } = useApp();
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);
  const [editors, setEditors] = useState(false);
  const cloud = backend?.kind === 'cloud';
  const ro = !canEdit(doc) || Boolean(doc.trash);
  const gp = gpOf(doc);
  const set = useCallback((fn: (g: GamePlan) => GamePlan) => update((d) => ({ ...d, gp: fn(gpOf(d)) })), [update]);
  const res = resultOf(doc, matches);
  const props: GpProps = { gp, ro, set };

  const pdf = async () => {
    setBusy(true);
    try {
      await downloadMatch(doc, players, team.name);
    } catch {
      toast('No se pudo crear el PDF. Recarga la página e inténtalo de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  };
  const trash = async () => {
    if (!(await confirm({ title: 'Eliminar plan de juego', text: `«${doc.name}» se mueve a la papelera. Puedes recuperarlo cuando quieras.`, confirmLabel: 'Mover a la papelera', danger: true }))) return;
    save('docs', { ...doc, trash: Date.now() });
    toast('Se movió a la papelera', 'info', { label: 'Deshacer', run: () => save('docs', { ...doc, trash: 0 }) });
    navigate('partidos');
  };

  return (
    <div className="match">
      <nav className="hcrumb" aria-label="Ruta">
        <button type="button" onClick={() => navigate('partidos')}>
          <ArrowLeft size={14} aria-hidden style={{ display: 'inline', verticalAlign: '-2px' }} /> Partidos
        </button>
        <span>›</span>
        <button type="button" aria-current="page">
          {doc.name}
        </button>
      </nav>
      {doc.trash > 0 && <div className="mwarn">Este plan está en la papelera. Para editarlo, restáuralo desde ahí.</div>}
      {cloud && <AuthorNote doc={doc} onAssign={(createdBy) => update((d) => ({ ...d, createdBy }))} />}

      <section className="mp-head">
        <div>
          <small>Plan de juego · {doc.category}</small>
          <h1>{doc.name}</h1>
          <p>
            {[fmtDate(doc.date), doc.tStart, gp.place, gp.event].filter(Boolean).join(' · ')}
            {res && <span className={`chip ${res.won === undefined ? '' : res.won ? 'ok' : 'bad'}`}>{res.text}</span>}
          </p>
        </div>
        <div className="dbtns">
          <Button variant="accent" icon={MonitorSmartphone} onClick={() => navigate(`partidos/plan/${doc.id}/cancha`)}>
            En la cancha
          </Button>
          <Button icon={FileDown} onClick={pdf} disabled={busy}>
            {busy ? 'Creando…' : 'PDF'}
          </Button>
          {cloud && isMine(doc) && (
            <Button icon={UserCheck} onClick={() => setEditors(true)}>
              Quién puede editar
            </Button>
          )}
          {canRemove(doc) && !doc.trash && (
            <Button icon={Trash2} onClick={trash}>
              Eliminar
            </Button>
          )}
        </div>
      </section>

      <div className="gtabs mp-tabs" role="tablist" aria-label="Partes del plan">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => navigate(`partidos/plan/${doc.id}/${k}`, { replace: true })}>
            {l}
            {k === 'rotaciones' && <Count n={ROT_ORDER.filter((z) => rotationFilled(rotationOf(gp, z))).length} />}
            {k === 'atacantes' && <Count n={gp.att.length} />}
          </button>
        ))}
      </div>

      {tab === 'ficha' && <Sheet doc={doc} update={update} {...props} />}
      {!ro && (tab === 'rotaciones' || tab === 'atacantes') && <ScoutFill gp={gp} set={set} />}
      {tab === 'rotaciones' && <Rotations {...props} />}
      {tab === 'atacantes' && <Attackers {...props} />}
      {tab === 'evaluacion' && <Review doc={doc} {...props} />}
      <EditorsDialog open={editors} onClose={() => setEditors(false)} />
    </div>
  );
}

const Count = ({ n }: { n: number }) => (n ? <small> {n}</small> : null);

const SIX_GRID = [4, 3, 2, 5, 6, 1];

function Sheet({ doc, update, gp, ro, set }: GpProps & { doc: PlanDoc; update: (fn: (d: PlanDoc) => PlanDoc) => void }) {
  const { t } = useI18n();
  const { players } = useTeam();
  const list = useMemo(
    () => players.filter((p) => p.active || gp.six.includes(p.id)).sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name)),
    [players, gp.six],
  );
  // Si ya estaba en otra zona, se intercambian
  const pick = (zone: number, id: string) =>
    set((g) => {
      const six = [...g.six];
      const other = id ? six.indexOf(id) : -1;
      if (other >= 0) six[other] = six[zone - 1];
      six[zone - 1] = id;
      return { ...g, six };
    });
  const setDate = (date: string) => date && update((d) => ({ ...d, date, month: date.slice(0, 7), year: date.slice(0, 4) }));

  return (
    <div className="mp-cols">
      <section className="dcard mp-wide">
        <h3>El partido</h3>
        <fieldset disabled={ro} className="mp-fs">
          <div className="exrow">
            <label className="fld">
              Rival
              <input value={gp.rival} maxLength={80} onChange={(e) => update((d) => ({ ...d, name: matchName(e.target.value), gp: { ...gpOf(d), rival: e.target.value } }))} />
            </label>
            <label className="fld">
              Fecha
              <input type="date" value={doc.date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="fld">
              Hora
              <input type="time" value={doc.tStart} onChange={(e) => update((d) => ({ ...d, tStart: e.target.value }))} />
            </label>
            <label className="fld">
              Lugar
              <input value={gp.place} maxLength={120} onChange={(e) => set((g) => ({ ...g, place: e.target.value }))} />
            </label>
            <label className="fld">
              Campeonato
              <input value={gp.event} maxLength={120} onChange={(e) => set((g) => ({ ...g, event: e.target.value }))} />
            </label>
          </div>
        </fieldset>
      </section>

      <section className="dcard">
        <h3>Nuestro plan</h3>
        <p className="hint">Frases cortas: es lo que verás en el tiempo fuera. Deja vacío lo que no uses.</p>
        <fieldset disabled={ro} className="mp-fs">
          {GP_SECTIONS.map((s) => (
            <Area key={s.k} label={s.t} hint={s.hint} value={gp.text[s.k] ?? ''} onChange={(v) => set((g) => ({ ...g, text: { ...g.text, [s.k]: v } }))} />
          ))}
        </fieldset>
      </section>

      <section className="dcard mp-top">
        <h3>Formación inicial</h3>
        {list.length ? (
          <fieldset disabled={ro} className="mp-fs">
            <div className="six-net" aria-hidden>
              Red
            </div>
            <div className="six-grid">
              {SIX_GRID.map((z) => (
                <label key={z}>
                  <span>Zona {z}</span>
                  <select className="input input-sm" value={list.some((p) => p.id === gp.six[z - 1]) ? gp.six[z - 1] : ''} onChange={(e) => pick(z, e.target.value)}>
                    <option value="">Elegir</option>
                    {list.map((p) => (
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
          </fieldset>
        ) : (
          <p className="hint">Todavía no hay {playerWords(doc.category).many} en {doc.category}. Agrega el plantel y aparecerá aquí.</p>
        )}
      </section>
    </div>
  );
}

function Review({ doc, gp, ro, set }: GpProps & { doc: PlanDoc }) {
  const { matches } = useTeam();
  const planned = GP_SECTIONS.filter((s) => gp.text[s.k]?.trim());
  const pend = toTrain(gp);
  const m = linkedMatch(doc, matches);
  const list = [...matches].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const mark = (k: (typeof planned)[number]['k'], v: GpMark) =>
    set((g) => {
      const marks = { ...g.ev.marks };
      if (marks[k] === v) delete marks[k];
      else marks[k] = v;
      return { ...g, ev: { ...g.ev, marks } };
    });

  return (
    <div className="mp-cols">
      <section className="dcard">
        <h3>¿Se cumplió el plan?</h3>
        {!planned.length && <p className="hint">Aquí aparece lo que escribas en la ficha, para marcar después del partido si se cumplió.</p>}
        <fieldset disabled={ro} className="mp-fs">
          {planned.map((s) => (
            <div key={s.k} className="mp-check">
              <div>
                <b>{s.t}</b>
                <span>{gp.text[s.k]}</span>
              </div>
              <div className="evcum" role="group" aria-label={`¿Se cumplió ${s.t}?`}>
                {MARKS.map((x) => (
                  <button key={x.k} type="button" className={`evc ${gp.ev.marks[s.k] === x.k ? 'on' : ''}`} aria-pressed={gp.ev.marks[s.k] === x.k} onClick={() => mark(s.k, x.k)}>
                    {x.t}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
        {pend.length > 0 && (
          <div className="notice" role="status">
            <b>Para entrenar:</b> {pend.map((s) => s.t.toLowerCase()).join(', ')}.
          </div>
        )}
      </section>
      <section className="dcard mp-top">
        <h3>Resultado y notas</h3>
        <fieldset disabled={ro} className="mp-fs">
          {!scoutResult(m) && (
            <label className="fld">
              <b>Resultado</b>
              <input value={gp.ev.result} maxLength={40} placeholder="Ej.: Ganado 3-1" onChange={(e) => set((g) => ({ ...g, ev: { ...g.ev, result: e.target.value } }))} />
            </label>
          )}
          <Area label="Qué funcionó" value={gp.ev.good} onChange={(good) => set((g) => ({ ...g, ev: { ...g.ev, good } }))} />
          <Area label="Qué entrenar esta semana" value={gp.ev.train} onChange={(train) => set((g) => ({ ...g, ev: { ...g.ev, train } }))} />
          <label className="fld">
            <b>Estadística del partido (.dvw)</b>
            <select
              value={m?.id ?? ''}
              onChange={(e) =>
                set((g) => {
                  const { matchId: _, ...rest } = g;
                  return e.target.value ? { ...rest, matchId: e.target.value } : rest;
                })
              }
            >
              <option value="">{list.length ? 'Sin estadística unida' : 'Todavía no hay partidos en Estadística'}</option>
              {list.map((x) => (
                <option key={x.id} value={x.id}>
                  {fmtDate(x.date)} · {x.dv.teams[0].name} vs {x.dv.teams[1].name}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        {m && (
          <div className="dbtns">
            <Button icon={BarChart3} onClick={() => navigate(`estadistica/${m.id}`)}>
              Ver estadística
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
