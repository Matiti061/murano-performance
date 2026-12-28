import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, Copy, Download, FileDown, FileStack, Files, PlayCircle, Printer, Repeat, Trash2, UserCheck } from 'lucide-react';
import { useApp, useTeam } from '../../data/store';
import {
  addBlockRow,
  addDaysD,
  blockOf,
  DAYS7,
  dShortDay,
  emptyEval,
  findSlot,
  FUND_GUESS,
  isoDate,
  kindLabel,
  LOCKED,
  monthLabel,
  monthWeeks,
  moveSession,
  parentObj,
  removeBlockRow,
  rowLabel,
  weekRange,
  MONTHLY,
  WEEKLY,
  cap,
  MESES,
} from '../../data/club';
import { dropFresh, freshDoc } from '../../data/fresh';
import { withAttendance } from '../../data/stats';
import { BLOCK_FUNDS } from '../../data/libSearch';
import type { DocKind, Exercise, PlanDoc } from '../../data/types';
import { useEditableDoc, useMedia } from '../../lib/hooks';
import { navigate } from '../../lib/router';
import { printWith } from '../../lib/print';
import { downloadPlans, withChildren } from '../../lib/downloadPlan';
import { Button, Spinner } from '../../components/ui';
import { Board } from '../../components/Board';
import { Modal } from '../../components/Modal';
import { useFeedback } from '../../components/feedback';
import { NotFound } from '../NotFound';
import { AnnualGrid, MonthGrid, SessionGrid, WeekGrid, type GridApi } from './Grids';
import { DuplicateDialog, ExportDialog, KineGuideDialog, KinePickDialog, ObjDialog } from './Dialogs';
import { ReviewBar } from './Review';
import { AuthorNote, EditorsDialog } from './Permissions';
import { EvalBox } from './EvalBox';
import { usePlanActions } from './actions';
import { TemplateChooser } from './NewPlan';
import { TrainMode } from './TrainMode';
import { repeatInfo, trainSteps } from '../../data/steps';
import { ExerciseDialog, LibraryPicker, blankExercise } from '../library/parts';
import { AttendanceSheet } from '../session/AttendanceSheet';
import { SessionWellness } from '../wellness/SessionWellness';

const PRINT_TITLE: Record<DocKind, string> = { year: 'anual', month: 'mensual', week: 'semanal', session: 'de la sesión', match: 'del partido' };

export function PlanEditor({ id, tab }: { id: string; tab?: string }) {
  const { docs, loaded, save, team, category, attendance, surveys } = useTeam();
  const saved = docs.find((p) => p.id === id);
  const doc = saved ?? freshDoc(team.id, category, id);
  const saveDoc = useCallback((d: PlanDoc) => save('docs', d), [save]);
  const { draft, update } = useEditableDoc(doc, saveDoc, 500);
  // La sesión nueva también se guarda si se pasó asistencia o se creó su encuesta
  const used = !saved && [...attendance, ...surveys].some((x) => x.sessionId === id);
  useEffect(() => {
    if (saved) dropFresh(id);
    else if (used && draft) saveDoc(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(saved), used, id]);
  if (!doc && !loaded) return <Spinner />;
  if (!doc || !draft) return <NotFound />;
  if (tab === 'cancha' && doc.kind === 'session') return <TrainMode key={doc.id} doc={draft} />;
  return <EditorBody key={doc.id} doc={draft} update={update} tab={tab} isNew={!saved} />;
}

function EditorBody({ doc, update, tab, isNew }: { doc: PlanDoc; update: (fn: (d: PlanDoc) => PlanDoc) => void; tab?: string; isNew: boolean }) {
  const { docs, me, save, attendance, team, canEdit, canRemove, isMine } = useTeam();
  const { backend } = useApp();
  const { toast, confirm } = useFeedback();
  const { openOrCreate, saveAsTemplate, repeatOn } = usePlanActions();
  const cloud = backend?.kind === 'cloud';
  const mayEdit = canEdit(doc);
  const ro = !mayEdit || (cloud && LOCKED.includes(doc.status));
  const [editorsOpen, setEditorsOpen] = useState(false);
  const lastFocus = useRef<string | null>(null);

  const [objPick, setObjPick] = useState<{ g: 'tec' | 'tac'; m: number | 'plan' } | null>(null);
  const [drawRow, setDrawRow] = useState<string | null>(null);
  const [libRow, setLibRow] = useState<string | null>(null);
  const [kineRow, setKineRow] = useState<string | null>(null);
  const [kineGuide, setKineGuide] = useState(false);
  const [exDraft, setExDraft] = useState<Exercise | null>(null);
  const [dup, setDup] = useState(false);
  const [exp, setExp] = useState(false);
  const [more, setMore] = useState(false);
  // En el celular la sesión abre en los ejercicios: datos y objetivos quedan plegados
  const phone = useMedia('(max-width: 760px)');
  const compact = phone && doc.kind === 'session';
  const [dataOpen, setDataOpen] = useState(false);
  const [startedNew] = useState(isNew);
  const folded = compact && !dataOpen;
  const [tplFor, setTplFor] = useState<{ kind: DocKind; ym: string; w: number; d: number } | null>(null);
  const section = doc.kind === 'session' && tab === 'asistencia' ? 'asistencia' : 'plan';

  const setCell = useCallback(
    (k: string, v: string) =>
      update((d) => {
        const cells = { ...d.cells };
        if (v === '') delete cells[k];
        else cells[k] = v;
        return { ...d, cells };
      }),
    [update],
  );
  const api: GridApi = useMemo(
    () => ({
      doc,
      ro,
      setCell,
      focusCell: (k) => (lastFocus.current = k),
      addRow: (g, rid) => update((d) => ({ ...d, rows: { ...d.rows, [g]: [...(d.rows[g] ?? []).filter((x) => x !== rid), rid] } })),
      delRow: async (g, rid, prefix) => {
        const filled = Object.entries(doc.cells).filter(([k, v]) => k.startsWith(prefix) && v.trim()).length + (doc.draw[rid]?.shapes.length ? 1 : 0);
        if (
          filled &&
          !(await confirm({
            title: `Quitar «${rowLabel(rid) !== rid ? rowLabel(rid) : [...MONTHLY, ...WEEKLY].flatMap((s) => s.r).find((r) => r[0] === rid)?.[1] ?? rid}»`,
            text: 'Esta fila tiene texto, minutos o dibujos. Si la quitas, se borran. ¿Quieres continuar?',
            confirmLabel: 'Quitar y borrar',
            danger: true,
          }))
        )
          return;
        if (doc.kind === 'session') return update((d) => removeBlockRow(d, rid));
        update((d) => {
          const cells = Object.fromEntries(Object.entries(d.cells).filter(([k]) => !k.startsWith(prefix)));
          const draw = { ...d.draw };
          delete draw[rid];
          return { ...d, cells, draw, rows: { ...d.rows, [g]: (d.rows[g] ?? []).filter((x) => x !== rid) } };
        });
      },
    }),
    [doc, ro, setCell, update, confirm],
  );

  const par = parentObj(docs, doc);
  const wk = monthWeeks(doc.month)[doc.week - 1];
  const todayIso = isoDate(new Date());
  const att = attendance.find((a) => a.sessionId === doc.id);

  const changeDate = (date: string) => {
    const moved = moveSession(doc, date, team.schedule);
    update((d) => moveSession(d, date, team.schedule));
    if (moved.month === doc.month && moved.week === doc.week && moved.day === doc.day) return;
    // La asistencia guarda su propia copia de la fecha
    if (att) save('attendance', { ...att, date });
    const other = docs.some(
      (p) => p.id !== doc.id && p.kind === 'session' && !p.trash && !p.tpl && p.category === doc.category && p.month === moved.month && p.week === moved.week && p.day === moved.day,
    );
    const where = `${DAYS7[moved.day]} de la semana ${moved.week} de ${monthLabel(moved.month)}`.toLowerCase();
    const hour = moved.tStart !== doc.tStart && moved.tStart ? `, a las ${moved.tStart} según el horario` : '';
    toast(other ? `La sesión se movió al ${where}${hour}. Ese día ya tenía otra sesión: quedaron las dos.` : `La sesión se movió al ${where}${hour}`, 'info');
  };

  const nObj = doc.obj.tec.length + doc.obj.tac.length + (doc.obj.text.trim() ? 1 : 0);
  const badTime = Boolean(doc.tStart && doc.tEnd) && doc.tEnd <= doc.tStart;
  const dataSummary = [
    badTime ? `Revisa la hora (${doc.tStart} a ${doc.tEnd})` : doc.tStart && doc.tEnd ? `${doc.tStart} a ${doc.tEnd}` : doc.tStart ? `Desde las ${doc.tStart}` : 'Falta la hora',
    doc.place,
    !doc.tpl && (nObj ? `${nObj} ${nObj === 1 ? 'objetivo' : 'objetivos'}` : 'Sin objetivos'),
  ]
    .filter(Boolean)
    .join(' · ');

  const goHomeLevel = (level: number) => {
    if (level === 0) navigate('');
    else if (level === 1) navigate(`mes/${doc.month}`);
    else navigate(`mes/${doc.month}/${doc.week}`);
  };

  const kid = (kind: DocKind, ym: string, w = 0, d = -1) => {
    const r = openOrCreate(kind, ym, w, d);
    if (r === 'tpl') setTplFor({ kind, ym, w, d });
  };

  // ---- Descarga en PDF ----
  const [pdfBusy, setPdfBusy] = useState(false);
  const family = doc.tpl || doc.kind !== 'month' ? [] : withChildren(doc, docs);
  const savePdf = async (complete = false) => {
    if (pdfBusy) return;
    setMore(false);
    setPdfBusy(true);
    try {
      await downloadPlans(withAttendance(complete ? family : [doc], attendance), team.name, complete);
    } catch {
      toast('No se pudo crear el PDF. Recarga la página e inténtalo de nuevo.', 'error');
    } finally {
      setPdfBusy(false);
    }
  };

  const trash = async () => {
    if (isNew) {
      dropFresh(doc.id);
      navigate(`mes/${doc.month}/${doc.week}`, { replace: true });
      return;
    }
    if (
      await confirm({
        title: 'Eliminar planificación',
        text: `«${doc.name || 'Planificación'}» se mueve a la papelera. Puedes recuperarla cuando quieras desde la Papelera.`,
        confirmLabel: 'Mover a la papelera',
        danger: true,
      })
    ) {
      save('docs', { ...doc, trash: Date.now() });
      toast('Se movió a la papelera', 'info', { label: 'Deshacer', run: () => save('docs', { ...doc, trash: 0 }) });
      navigate(doc.kind === 'year' || doc.kind === 'month' ? '' : `mes/${doc.month}${doc.kind === 'session' ? `/${doc.week}` : ''}`);
    }
  };

  // ---- Inserción desde la biblioteca ----
  const insertExercise = (x: Exercise) => {
    if (!libRow) return;
    const busy = (d: PlanDoc) => Boolean((d.cells[`${libRow}|t`] ?? '').trim() || d.draw[libRow]?.shapes.length);
    update((d0) => {
      // Si el lugar ya tiene un ejercicio, el nuevo se suma al bloque con sus propios minutos y dibujo
      const { doc: d, id: row } = busy(d0) ? addBlockRow(d0, blockOf(libRow)) : { doc: d0, id: libRow };
      const t = [x.name, x.desc, x.cues && `Consignas: ${x.cues}`, x.volume && `Volumen: ${x.volume}`].filter(Boolean).join('\n');
      const cells = { ...d.cells, [`${row}|t`]: t };
      if (!(cells[`${row}|m`] ?? '').trim() && x.minutes) cells[`${row}|m`] = String(x.minutes);
      const draw = { ...d.draw };
      if (x.drawing?.shapes.length) draw[row] = structuredClone(x.drawing);
      return { ...d, cells, draw };
    });
    toast(busy(doc) ? `Se agregó otro ejercicio en «${rowLabel(blockOf(libRow))}»` : 'Ejercicio insertado en la sesión', 'success');
    setLibRow(null);
  };

  const saveToLibrary = (row: string) => {
    const txt = (doc.cells[`${row}|t`] ?? '').trim();
    const lines = txt.split('\n');
    setExDraft({
      ...blankExercise(me.name),
      name: (lines[0] || rowLabel(row)).slice(0, 100),
      desc: txt,
      fundamento: FUND_GUESS[blockOf(row)] ?? '',
      minutes: Number(doc.cells[`${row}|m`]) || undefined,
      drawing: doc.draw[row] ? structuredClone(doc.draw[row]) : undefined,
      cats: doc.category,
    });
  };

  // ---- Repetir la sesión ----
  const next = isNew ? null : repeatInfo(doc, todayIso);
  const nextDate = next?.date ?? '';
  const nextLabel = next?.label ?? '';
  const nextTitle = next?.title ?? '';
  const repeat = () => {
    setMore(false);
    const busy = repeatOn(doc, nextDate);
    if (busy) toast(`El ${nextLabel} ya tiene una sesión. No se copió nada.`, 'info', { label: 'Abrirla', run: () => navigate(`p/${busy.id}`) });
    else toast(`Copia lista para el ${nextLabel}. La original no cambia.`, 'success');
  };

  const clearKine = () =>
    update((d) => ({ ...d, cells: Object.fromEntries(Object.entries(d.cells).filter(([k]) => !/^k(mov|for|est)\|/.test(k))) }));

  const fillKine = () =>
    update((d) => {
      const cells = { ...d.cells };
      if (!cells['kmov|m']) cells['kmov|m'] = '5';
      if (!cells['kfor|m']) cells['kfor|m'] = '10';
      if (!cells['kest|m']) cells['kest|m'] = '5';
      return { ...d, cells };
    });

  // ---- Ayuda memoria: lo que dice la mensual para esta semana ----
  const ayuda = useMemo(() => {
    if (doc.kind !== 'session' && doc.kind !== 'week') return null;
    const m = findSlot(docs, 'month', doc.category, doc.month);
    if (!m) return null;
    const j = doc.week - 1;
    const items = MONTHLY.flatMap((s) => s.r.map((r) => [r[1], (m.cells[`${r[0]}_${j}`] ?? '').trim()] as const).filter(([, v]) => v));
    return { items };
  }, [doc, docs]);

  const copyToFocused = (text: string) => {
    const k = lastFocus.current;
    if (!k || ro) {
      toast('Toca primero la celda donde quieres copiarlo.', 'info');
      return;
    }
    const prev = (doc.cells[k] ?? '').trim();
    setCell(k, prev ? `${prev}\n${text}` : text);
  };

  // Mientras se arma, el botón está siempre en su lugar: si apareciera al escribir, correría los campos
  const ready = trainSteps(doc).length > 0;
  const court =
    doc.kind === 'session' && !doc.tpl && (ready || !ro) ? (
      <Button disabled={!ready} title={ready ? undefined : 'Se activa al escribir el primer ejercicio'} size={compact ? 'lg' : 'sm'} variant="accent" block={compact} icon={PlayCircle} onClick={() => navigate(`p/${doc.id}/cancha`)}>
        En la cancha
      </Button>
    ) : null;

  return (
    <div className={`editor kind-${doc.kind}`}>
      {/* Ruta */}
      {compact && !doc.tpl && (
        <button type="button" className="sback no-print" onClick={() => goHomeLevel(2)}>
          <ChevronLeft size={18} aria-hidden /> Semana {doc.week} · {monthLabel(doc.month)}
        </button>
      )}
      <nav className="hcrumb ed-crumb no-print" aria-label="Ruta" hidden={compact && !doc.tpl}>
        <button type="button" onClick={() => goHomeLevel(0)}>
          Inicio
        </button>
        <span>›</span>
        <button type="button" title="Ver las categorías" onClick={() => navigate('carpetas')}>
          {doc.category || 'Sin categoría'}
        </button>
        <span>›</span>
        {doc.kind === 'year' && <button aria-current="page">Plan anual {doc.year}</button>}
        {doc.kind === 'month' && <button aria-current="page">{monthLabel(doc.month)}</button>}
        {(doc.kind === 'week' || doc.kind === 'session') && (
          <>
            <button type="button" onClick={() => goHomeLevel(1)}>
              {monthLabel(doc.month)}
            </button>
            <span>›</span>
            {doc.kind === 'week' ? (
              <button aria-current="page">Semana {doc.week}</button>
            ) : (
              <>
                <button type="button" onClick={() => goHomeLevel(2)}>
                  Semana {doc.week}
                </button>
                <span>›</span>
                <button aria-current="page">{DAYS7[doc.day] ?? 'Sesión'}</button>
              </>
            )}
          </>
        )}
      </nav>

      <div className="print-head print-only">
        <img src={`${import.meta.env.BASE_URL}brand/logo-full.png`} alt="" />
        <div>
          <b>{team.name}</b>
          <span>Planificación {PRINT_TITLE[doc.kind]} · Voleibol</span>
        </div>
      </div>

      {cloud && <AuthorNote doc={doc} onAssign={(createdBy) => update((d) => ({ ...d, createdBy }))} />}
      {cloud && !doc.tpl && <ReviewBar doc={doc} onChange={update} />}

      {compact && (
        <button type="button" className="sdata no-print" aria-expanded={dataOpen} aria-controls="datos-plan" onClick={() => setDataOpen((o) => !o)}>
          <span>
            <b>{doc.name || 'Sesión'}</b>
            <small>{dataSummary}</small>
          </span>
          <em>{dataOpen ? 'Ocultar' : 'Ver datos'}</em>
          <ChevronDown size={18} aria-hidden />
        </button>
      )}

      {!folded && doc.kind !== 'year' && !doc.tpl && (
        <div className="objb no-print">
          <div className="objh">
            <b>Objetivos</b>
            {!ro && (
              <span>
                <Button size="sm" onClick={() => setObjPick({ g: 'tec', m: 'plan' })}>
                  Elegir técnicos
                </Button>
                <Button size="sm" onClick={() => setObjPick({ g: 'tac', m: 'plan' })}>
                  Elegir tácticos
                </Button>
                {par && (
                  <Button size="sm" onClick={() => update((d) => ({ ...d, obj: { tec: par.tec, tac: par.tac, text: par.text } }))}>
                    Traer de {par.from}
                  </Button>
                )}
              </span>
            )}
          </div>
          <div className="objr">
            <span>Técnicos</span>
            <div className="chips">{doc.obj.tec.length ? doc.obj.tec.map((x) => <span key={x} className="chip">{x}</span>) : <span className="hint">Sin objetivos elegidos</span>}</div>
          </div>
          <div className="objr">
            <span>Tácticos</span>
            <div className="chips">{doc.obj.tac.length ? doc.obj.tac.map((x) => <span key={x} className="chip">{x}</span>) : <span className="hint">Sin objetivos elegidos</span>}</div>
          </div>
          <label className="objt">
            Objetivo propio / notas
            <textarea
              rows={1}
              readOnly={ro}
              value={doc.obj.text}
              placeholder={doc.kind === 'month' ? 'Opcional.' : 'Opcional. Se puede editar sin cambiar la mensual.'}
              onChange={(e) => update((d) => ({ ...d, obj: { ...d.obj, text: e.target.value } }))}
            />
          </label>
        </div>
      )}

      {/* Datos de la planificación */}
      <section id="datos-plan" className={`meta ${folded ? 'folded' : ''}`} aria-label="Datos de la planificación">
        <label className="wide">
          Nombre de la planificación
          <input value={doc.name} readOnly={ro} autoComplete="off" onChange={(e) => update((d) => ({ ...d, name: e.target.value }))} />
        </label>
        <label>
          Categoría
          <input value={doc.category} readOnly />
        </label>
        {doc.kind !== 'year' && (
          <label>
            {doc.kind === 'month' ? 'Mes' : doc.kind === 'week' ? 'Semana' : 'Semana del mes'}
            <input
              value={doc.kind === 'month' ? monthLabel(doc.month) : `Semana ${doc.week} · ${wk ? weekRange(wk) : monthLabel(doc.month)}`}
              readOnly
            />
          </label>
        )}
        <label>
          Entrenador
          <input value={doc.coach} readOnly={ro} autoComplete="off" onChange={(e) => update((d) => ({ ...d, coach: e.target.value }))} />
        </label>
        <label>
          Temporada
          <input value={doc.season} readOnly={ro} autoComplete="off" onChange={(e) => update((d) => ({ ...d, season: e.target.value }))} />
        </label>
        {doc.kind === 'session' && (
          <>
            <label className="wide">
              Fecha de la sesión
              <input type="date" value={doc.date} readOnly={ro} onChange={(e) => changeDate(e.target.value)} />
              <em className="dtxt">{doc.date ? new Date(`${doc.date}T00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }) : ''}</em>
            </label>
            <label>
              Hora de inicio
              <input type="time" value={doc.tStart} readOnly={ro} onChange={(e) => update((d) => ({ ...d, tStart: e.target.value }))} />
            </label>
            <label>
              Hora de término
              <input type="time" value={doc.tEnd} readOnly={ro} aria-invalid={badTime} onChange={(e) => update((d) => ({ ...d, tEnd: e.target.value }))} />
              {badTime && <em className="dtxt bad">Tiene que ser después de la hora de inicio.</em>}
            </label>
            <label>
              Cancha
              <input value={doc.place ?? ''} readOnly={ro} maxLength={60} autoComplete="off" placeholder="Ej.: Cancha 1" onChange={(e) => update((d) => ({ ...d, place: e.target.value }))} />
            </label>
          </>
        )}
      </section>

      {startedNew && <p className="hint newp no-print">Sesión nueva: se guarda sola apenas escribas algo.</p>}
      {compact && section === 'plan' && court && <div className="courtgo no-print">{court}</div>}

      {/* Pestañas y acciones */}
      <div className="bar no-print">
        <div className="tabs" role="tablist">
          <button type="button" role="tab" className="tab" aria-selected={section === 'plan'} onClick={() => section !== 'plan' && navigate(`p/${doc.id}`, { replace: true })}>
            {doc.kind === 'year' ? 'Anual' : doc.kind === 'month' ? 'Mensual' : doc.kind === 'week' ? 'Semanal' : 'Sesión'}
          </button>
          {doc.kind === 'session' && (
            <button type="button" role="tab" className="tab" aria-selected={section === 'asistencia'} onClick={() => section !== 'asistencia' && navigate(`p/${doc.id}/asistencia`, { replace: true })}>
              {compact ? 'Asistencia' : 'Asistencia y wellness'}
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', position: 'relative' }}>
          {ro && mayEdit && <span className="hint">Solo lectura mientras está {doc.status === 'aprobada' ? 'aprobada' : doc.status === 'ejecutada' ? 'ejecutada' : 'en revisión'}</span>}
          {!compact && court}
          {!compact && nextDate && (
            <Button size="sm" icon={Repeat} title={`Copia para el ${nextLabel}`} onClick={repeat}>
              {nextTitle}
            </Button>
          )}
          {!compact && (
            <Button size="sm" icon={FileDown} disabled={pdfBusy} onClick={() => void savePdf()}>
              {pdfBusy ? 'Creando PDF…' : 'Descargar PDF'}
            </Button>
          )}
          {!compact && (
            <Button size="sm" icon={Printer} onClick={() => printWith(doc.kind === 'session' ? 'portrait' : 'landscape')}>
              Imprimir
            </Button>
          )}
          <Button size="sm" onClick={() => setMore(true)} aria-haspopup="dialog">
            Más <ChevronDown size={14} aria-hidden style={{ display: 'inline', verticalAlign: '-2px' }} />
          </Button>
        </div>
      </div>

      {/* Accesos a semanas / sesiones / meses */}
      {section === 'plan' && doc.kind === 'month' && !doc.tpl && (
        <div className="kids no-print">
          <h3>Sesiones de {monthLabel(doc.month)}</h3>
          <p className="hint">Toca un día para abrir su sesión o crearla.</p>
          <div className="wkl">
            {monthWeeks(doc.month).map((w) => (
              <section key={w.n} className="wkr" aria-label={`Semana ${w.n}`}>
                <p>
                  <b>Semana {w.n}</b> <span>{weekRange(w)}</span>
                </p>
                <div className="wkd">
                  {DAYS7.map((dn, d) => {
                    const f = findSlot(docs, 'session', doc.category, doc.month, w.n, d);
                    const day = addDaysD(w.mon, d);
                    const rest = !f && me.days && !me.days.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        className={`wkb ${f ? 'has' : ''} ${rest ? 'rest' : ''} ${isoDate(day) === todayIso ? 'today' : ''}`}
                        aria-label={`${f ? 'Abrir' : 'Crear'} sesión del ${dn.toLowerCase()} ${dShortDay(day)}`}
                        onClick={() => kid('session', doc.month, w.n, d)}
                      >
                        <span>{dn.slice(0, 3)}</span>
                        <b>{day.getDate()}</b>
                        <em>{f ? 'Abrir' : '+'}</em>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
      {section === 'plan' && doc.kind === 'week' && (
        <div className="kids no-print">
          <h3>Sesiones de la semana {doc.week}</h3>
          <p className="hint">Una sesión por día. Toca un día para abrirla o crearla.</p>
          <div className="kgrid">
            {DAYS7.map((dn, d) => {
              const f = findSlot(docs, 'session', doc.category, doc.month, doc.week, d);
              return (
                <button key={d} type="button" className={`kbtn ${f ? 'has' : ''}`} onClick={() => kid('session', doc.month, doc.week, d)}>
                  <b>{dn}</b>
                  <span>{wk ? dShortDay(addDaysD(wk.mon, d)) : ''}</span>
                  <em>{f ? 'Abrir sesión' : '+ Crear sesión'}</em>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {section === 'plan' && doc.kind === 'year' && (
        <div className="kids no-print">
          <h3>Meses de {doc.year}</h3>
          <p className="hint">Cada mes tiene su planificación mensual y recibe los objetivos de este plan.</p>
          <div className="kgrid">
            {Array.from({ length: 12 }, (_, i) => i).map((i) => {
              const ymx = `${doc.year}-${String(i + 1).padStart(2, '0')}`;
              const f = findSlot(docs, 'month', doc.category, ymx);
              return (
                <button key={i} type="button" className={`kbtn ${f ? 'has' : ''}`} onClick={() => kid('month', ymx)}>
                  <b>{cap(MESES[i])}</b>
                  <span>{doc.year}</span>
                  <em>{f ? 'Abrir mensual' : '+ Crear mensual'}</em>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {section === 'plan' && (
        <>
          {doc.kind === 'month' && !ro && (
            <details className="ayb no-print" open>
              <summary>Ayuda memoria</summary>
              <p>Empieza por una semana: escribe el énfasis de cada fundamento en una frase corta.</p>
              <p>Recuerda: si una semana trabajas pelota alta, el bloqueo de esa semana va en lectura.</p>
            </details>
          )}
          {ayuda && !ro && (doc.kind === 'week' || ayuda.items.length > 0) && (
            <details className="ayb no-print" open={!compact}>
              <summary>Ayuda memoria · lo que dice la mensual para esta semana</summary>
              {ayuda.items.length ? (
                <>
                  <p>Toca un recuadro para copiarlo a la celda que estás editando.</p>
                  <div className="chips" style={{ marginTop: 6 }}>
                    {ayuda.items.map(([l, v], i) => (
                      <button key={i} type="button" className="ayc" onClick={() => copyToFocused(v)} title={`${l}: ${v}`}>
                        <b>{l}:</b> {v.length > 60 ? `${v.slice(0, 60)}…` : v}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p>La mensual todavía no tiene nada escrito para esta semana.</p>
              )}
            </details>
          )}
          {doc.kind === 'month' && <MonthGrid api={api} />}
          {doc.kind === 'week' && <WeekGrid api={api} days={me.days} />}
          {doc.kind === 'session' && (
            <SessionGrid
              api={api}
              act={{
                draw: setDrawRow,
                libPick: setLibRow,
                libSave: saveToLibrary,
                kinePick: setKineRow,
                kineGuide: () => setKineGuide(true),
                kineFill: fillKine,
                kineClear: clearKine,
                another: (block) => update((d) => addBlockRow(d, block).doc),
              }}
            />
          )}
          {doc.kind === 'year' && <AnnualGrid api={api} onPick={(m, g) => setObjPick({ g, m })} />}
          {doc.kind === 'session' && !doc.tpl && <EvalBox doc={doc} readOnly={!mayEdit} onChange={update} attendance={att} />}
        </>
      )}

      {section === 'asistencia' && (
        <div className="stack">
          <SessionWellness session={doc} />
          <AttendanceSheet session={doc} />
        </div>
      )}

      <p className="foot no-print">
        Los cambios se guardan solos{cloud ? ' y se sincronizan con el resto del cuerpo técnico' : ' en este dispositivo'}. Con
        «Descargar PDF» guardas esta planificación como archivo.
      </p>

      {/* Diálogos */}
      <Modal open={more} onClose={() => setMore(false)} title={kindLabel(doc)} size="sm">
        <div className="bsh sm">
          {compact && nextDate && (
            <button type="button" onClick={repeat}>
              <Repeat size={24} aria-hidden />
              <div>
                <b>{nextTitle}</b>
                <span>Copia para el {nextLabel}</span>
              </div>
            </button>
          )}
          {compact && (
            <button type="button" disabled={pdfBusy} onClick={() => void savePdf()}>
              <FileDown size={24} aria-hidden />
              <div>
                <b>Descargar PDF</b>
                <span>Para guardarla o enviarla</span>
              </div>
            </button>
          )}
          {family.length > 1 && (
            <button type="button" disabled={pdfBusy} onClick={() => void savePdf(true)}>
              <Files size={24} aria-hidden />
              <div>
                <b>PDF del mes completo</b>
                <span>Con sus sesiones, en un solo archivo</span>
              </div>
            </button>
          )}
          {compact && (
            <button
              type="button"
              onClick={() => {
                setMore(false);
                // Espera a que se cierre este menú para que no salga en la hoja
                setTimeout(() => printWith('portrait'), 300);
              }}
            >
              <Printer size={24} aria-hidden />
              <div>
                <b>Imprimir</b>
                <span>En papel</span>
              </div>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMore(false);
              setDup(true);
            }}
          >
            <Copy size={24} aria-hidden />
            <div>
              <b>Duplicar</b>
              <span>{doc.kind === 'month' ? 'Copiar a otro mes o categoría' : 'Copiar a otro día, semana o categoría'}</span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              setMore(false);
              saveAsTemplate(doc);
              toast('Plantilla guardada. Aparece al crear una planificación de este tipo.', 'success');
            }}
          >
            <FileStack size={24} aria-hidden />
            <div>
              <b>Guardar como plantilla</b>
              <span>Para empezar otras desde esta</span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              setMore(false);
              setExp(true);
            }}
          >
            <Download size={24} aria-hidden />
            <div>
              <b>Exportar</b>
              <span>Texto para pasarla a un colega</span>
            </div>
          </button>
          {cloud && isMine(doc) && (
            <button
              type="button"
              onClick={() => {
                setMore(false);
                setEditorsOpen(true);
              }}
            >
              <UserCheck size={24} aria-hidden />
              <div>
                <b>Autorizar a otros entrenadores</b>
                <span>Elegir quién puede editar mis planificaciones</span>
              </div>
            </button>
          )}
          {canRemove(doc) && (
            <button
              type="button"
              onClick={() => {
                setMore(false);
                void trash();
              }}
            >
              <Trash2 size={24} aria-hidden style={{ color: 'var(--bad)' }} />
              <div>
                <b style={{ color: 'var(--bad)' }}>Eliminar</b>
                <span>Se mueve a la papelera</span>
              </div>
            </button>
          )}
        </div>
      </Modal>

      <ObjDialog
        open={Boolean(objPick)}
        title={objPick ? `${objPick.g === 'tec' ? 'Objetivos técnicos' : 'Objetivos tácticos'}${objPick.m !== 'plan' ? ` · ${cap(MESES[objPick.m])}` : ''}` : ''}
        group={objPick?.g ?? 'tec'}
        category={doc.category}
        selected={objPick ? (objPick.m === 'plan' ? doc.obj[objPick.g] : (doc.annualObj?.[objPick.m]?.[objPick.g] ?? [])) : []}
        onClose={() => setObjPick(null)}
        onSave={(list) => {
          if (!objPick) return;
          const { g, m } = objPick;
          if (m === 'plan') update((d) => ({ ...d, obj: { ...d.obj, [g]: list } }));
          else
            update((d) => {
              const ao = (d.annualObj ?? Array.from({ length: 12 }, () => ({ tec: [], tac: [] }))).map((x, i) => (i === m ? { ...x, [g]: list } : x));
              return { ...d, annualObj: ao };
            });
        }}
      />
      <Board
        open={drawRow !== null}
        initial={drawRow ? doc.draw[drawRow] : undefined}
        title={drawRow ? `${rowLabel(drawRow)} · ${DAYS7[doc.day] ?? ''}` : ''}
        onClose={(d) => {
          const row = drawRow;
          setDrawRow(null);
          if (!row) return;
          update((x) => {
            const draw = { ...x.draw };
            if (d && d.shapes.length) draw[row] = d;
            else delete draw[row];
            return { ...x, draw };
          });
        }}
      />
      {libRow && (
        <LibraryPicker
          block={rowLabel(blockOf(libRow))}
          funds={BLOCK_FUNDS[blockOf(libRow)] ?? []}
          category={doc.category}
          onPick={insertExercise}
          onClose={() => setLibRow(null)}
        />
      )}
      <ExerciseDialog draft={exDraft} onClose={() => setExDraft(null)} />
      <KinePickDialog row={kineRow} text={kineRow ? (doc.cells[`${kineRow}|t`] ?? '') : ''} onSave={(t) => kineRow && setCell(`${kineRow}|t`, t)} onClose={() => setKineRow(null)} />
      <KineGuideDialog open={kineGuide} onClose={() => setKineGuide(false)} />
      <EditorsDialog open={editorsOpen} onClose={() => setEditorsOpen(false)} />
      <DuplicateDialog doc={dup ? doc : null} onClose={() => setDup(false)} />
      <ExportDialog doc={exp ? doc : null} onClose={() => setExp(false)} />
      <TemplateChooser target={tplFor} onClose={() => setTplFor(null)} />
    </div>
  );
}

export { emptyEval };
