import { memo, useState, type ReactNode } from 'react';
import { Library, Upload } from 'lucide-react';
import {
  ANN,
  availMin,
  addDaysD,
  CAT_GROUPS,
  dayMins,
  DAYS7,
  fmtMin,
  isoWeek,
  KINE,
  KX,
  MESES,
  MONTHLY,
  monthWeeks,
  planSections,
  blockOf,
  blockRows,
  sessionBlocks,
  weekInfo,
  weekRange,
  WEEKLY,
  cap,
  dShortDay,
  type Section,
} from '../../data/club';
import { isMini, MINI_HINT, MINI_SPEC } from '../../data/mini';
import type { Drawing, PlanDoc } from '../../data/types';
import { CourtThumb } from '../../components/Court';
import { useMedia } from '../../lib/hooks';
import { onGridKeyDown } from '../../lib/gridKeys';

void CAT_GROUPS;

export interface GridApi {
  doc: PlanDoc;
  ro: boolean;
  setCell(key: string, value: string): void;
  addRow(group: string, id: string): void;
  delRow(group: string, id: string, cellPrefix: string): void;
  focusCell(key: string): void;
}

// ---------------- Celdas ----------------

export const Cell = memo(function Cell({
  k,
  value,
  ro,
  label,
  onChange,
  onFocus,
  rows = 1,
  placeholder,
}: {
  k: string;
  value: string;
  ro: boolean;
  label: string;
  onChange: (k: string, v: string) => void;
  onFocus?: (k: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <textarea
      rows={rows}
      value={value}
      readOnly={ro}
      aria-label={label}
      data-k={k}
      placeholder={ro ? undefined : placeholder}
      onFocus={() => onFocus?.(k)}
      onChange={(e) => onChange(k, e.target.value)}
    />
  );
});

/** Encabezado de sección que se puede contraer. */
function SecRow({ s, span, collapsed, onToggle, extra }: { s: { t: string; c: string }; span: number; collapsed: boolean; onToggle: () => void; extra?: ReactNode }) {
  return (
    <tr className={`sec ${s.c}`}>
      <th colSpan={span}>
        <button type="button" className="sectog no-print" aria-expanded={!collapsed} onClick={onToggle}>
          <span className="car" aria-hidden>
            {collapsed ? '▸' : '▾'}
          </span>
          <span>{s.t}</span>
        </button>
        <span className="print-only">{s.t}</span>
        {extra}
      </th>
    </tr>
  );
}

export function SecBar({ onAll }: { onAll: (collapsed: boolean) => void }) {
  return (
    <div className="secbar no-print">
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onAll(true)}>
        Contraer todo
      </button>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onAll(false)}>
        Expandir todo
      </button>
      <span className="hint">Toca el título de cada etapa para mostrarla u ocultarla.</span>
    </div>
  );
}

function useCollapse() {
  const [state, setState] = useState<Record<string, boolean>>({});
  return {
    is: (k: string, initial = false) => state[k] ?? initial,
    toggle: (k: string, initial = false) => setState((s) => ({ ...s, [k]: !(s[k] ?? initial) })),
    all: (keys: string[], v: boolean) => setState(Object.fromEntries(keys.map((k) => [k, v]))),
  };
}

/** Fila de "+ Agregar fundamento" con su menú. */
function AddRowLine({
  sec,
  shownIds,
  span,
  onAdd,
  labelAdd,
  emptyText,
}: {
  sec: { c: string; r: [string, string][] };
  shownIds: string[];
  span: number;
  onAdd: (id: string) => void;
  labelAdd: string;
  emptyText: string;
}) {
  const [open, setOpen] = useState(false);
  const left = sec.r.filter((r) => !shownIds.includes(r[0]));
  return (
    <tr className={`addrow no-print ${sec.c}`}>
      <td colSpan={span}>
        {!shownIds.length && <span className="hint">{emptyText} </span>}
        {left.length ? (
          <>
            <button type="button" className="btn btn-secondary btn-sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              + {labelAdd}
            </button>
            {open && (
              <span className="rowmenu">
                {left.map((r) => (
                  <button
                    key={r[0]}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setOpen(false);
                      onAdd(r[0]);
                    }}
                  >
                    {r[1]}
                  </button>
                ))}
              </span>
            )}
          </>
        ) : (
          <span className="hint">Ya agregaste todos.</span>
        )}
      </td>
    </tr>
  );
}

/** Filas visibles de un grupo opcional: las agregadas o las que tienen texto. */
function shownRows(doc: PlanDoc, sec: Section, group: string, hasText: (id: string) => boolean) {
  if (!sec.g) return sec.r.map((r) => r[0]);
  const sel = doc.rows[group] ?? [];
  return sec.r.filter((r) => sel.includes(r[0]) || hasText(r[0])).map((r) => r[0]);
}

function DayBar({ items, sel, onSel, label }: { items: { d: number; b: string; s?: string; has?: boolean }[]; sel: number; onSel: (d: number) => void; label: string }) {
  if (items.length < 2) return null;
  return (
    <div className="daybar no-print" role="tablist" aria-label={label}>
      {items.map((it) => (
        <button
          key={it.d}
          type="button"
          role="tab"
          className={`dchip ${it.d === sel ? 'on' : ''} ${it.has ? 'has' : ''}`}
          aria-selected={it.d === sel}
          onClick={() => onSel(it.d)}
        >
          <b>{it.b}</b>
          {it.s !== undefined && <span>{it.s}</span>}
        </button>
      ))}
    </div>
  );
}

// ---------------- Mensual ----------------

export function MonthGrid({ api }: { api: GridApi }) {
  const { doc, ro, setCell, addRow, delRow, focusCell } = api;
  const weeks = monthWeeks(doc.month);
  const cols = weeks.length ? weeks.map((_, i) => i) : [0, 1, 2, 3];
  const now = weekInfo(new Date());
  const nowCol = now.ym === doc.month ? now.n - 1 : -1;
  const [sel, setSel] = useState(nowCol >= 0 ? nowCol : 0);
  const col = useCollapse();
  const mobile = useMedia('(max-width: 760px)');
  const span = cols.length + 1;
  const val = (k: string) => doc.cells[k] ?? '';
  const hasText = (id: string) => cols.some((j) => val(`${id}_${j}`).trim());
  const inUse = (id: string) => hasText(id) || Object.values(doc.rows).some((l) => l.includes(id));
  const tdCls = (j: number) => `${j === nowCol ? 'now ' : ''}${j === sel ? 'dsel' : ''}`;

  return (
    <>
      <SecBar onAll={(v) => col.all(MONTHLY.map((s) => s.t), v)} />
      <DayBar label="Semana" sel={sel} onSel={setSel} items={cols.map((j) => ({ d: j, b: `S${j + 1}`, s: weeks[j] ? dShortDay(weeks[j].mon) : '' }))} />
      <div className={`wrap tall ${mobile ? 'cards' : ''}`}>
        <table className="grid m" onKeyDown={onGridKeyDown}>
          <thead>
            <tr>
              <th className="lab">Semana del mes</th>
              {cols.map((j) => (
                <th key={j} className={j === nowCol ? 'nowh' : ''}>
                  Semana {j + 1}
                  {weeks[j] && <small>{weekRange(weeks[j])}</small>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="static sec-tec">
              <th className="lab">Semana del año</th>
              {cols.map((j) => (
                <td key={j} data-d={j} className={tdCls(j)}>
                  {weeks[j] ? `N° ${isoWeek(weeks[j].mon)}` : '–'}
                  {j === nowCol && <span className="hoy">Esta semana</span>}
                </td>
              ))}
            </tr>
            {planSections(MONTHLY, doc.category, inUse).map((s) => {
              const ids = shownRows(doc, s, s.g ?? '', hasText);
              const collapsed = col.is(s.t);
              return (
                <SectionRows key={s.t}>
                  <SecRow s={s} span={span} collapsed={collapsed} onToggle={() => col.toggle(s.t)} />
                  {!collapsed &&
                    s.r
                      .filter((r) => ids.includes(r[0]))
                      .map((r) => (
                        <tr key={r[0]} className={s.c}>
                          <th className="lab" scope="row">
                            {r[1]}
                            {s.g && !ro && (
                              <button type="button" className="rowx no-print" aria-label={`Quitar la fila ${r[1]}`} title="Quitar fila" onClick={() => delRow(s.g!, r[0], `${r[0]}_`)}>
                                ×
                              </button>
                            )}
                          </th>
                          {cols.map((j) => (
                            <td key={j} data-d={j} className={tdCls(j)}>
                              <Cell k={`${r[0]}_${j}`} value={val(`${r[0]}_${j}`)} ro={ro} label={`${r[1]} · semana ${j + 1}`} placeholder={mobile ? 'Escribe aquí' : undefined} onChange={setCell} onFocus={focusCell} />
                            </td>
                          ))}
                        </tr>
                      ))}
                  {!collapsed && s.g && !ro && (
                    <AddRowLine
                      sec={s}
                      shownIds={ids}
                      span={span}
                      onAdd={(id) => addRow(s.g!, id)}
                      labelAdd={s.g === 'tec' ? 'Agregar fundamento' : 'Agregar sistema de juego'}
                      emptyText={s.g === 'tec' ? 'Todavía no agregaste ningún fundamento.' : 'Todavía no agregaste ninguno.'}
                    />
                  )}
                </SectionRows>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function SectionRows({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

// ---------------- Semanal ----------------

export function WeekGrid({ api, days }: { api: GridApi; days: number[] | null }) {
  const { doc, ro, setCell, addRow, delRow, focusCell } = api;
  const [all, setAll] = useState(false);
  const wk = monthWeeks(doc.month)[doc.week - 1];
  const val = (k: string) => doc.cells[k] ?? '';
  const dayHas = (d: number) => Object.entries(doc.cells).some(([k, v]) => k.endsWith(`_${d}`) && v.trim());
  const shown = [0, 1, 2, 3, 4, 5, 6].filter((d) => all || !days || days.includes(d) || dayHas(d));
  const today = new Date();
  const todayCol = wk ? Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - wk.mon.getTime()) / 864e5) : -1;
  const [sel, setSel] = useState(shown.includes(todayCol) ? todayCol : (shown[0] ?? 0));
  const col = useCollapse();
  const mobile = useMedia('(max-width: 760px)');
  const span = shown.length + 1;
  const hasText = (id: string) => [0, 1, 2, 3, 4, 5, 6].some((d) => val(`${id}_${d}`).trim());
  const inUse = (id: string) => hasText(id) || Object.values(doc.rows).some((l) => l.includes(id));
  const tdCls = (d: number) => `${d === todayCol ? 'now ' : ''}${d === sel ? 'dsel' : ''}`;

  return (
    <>
      <SecBar onAll={(v) => col.all(WEEKLY.map((s) => s.t), v)} />
      <DayBar
        label="Día"
        sel={sel}
        onSel={setSel}
        items={shown.map((d) => ({ d, b: DAYS7[d].slice(0, 3), s: wk ? String(addDaysD(wk.mon, d).getDate()) : '', has: dayHas(d) }))}
      />
      <div className={`wrap tall ${mobile ? 'cards' : ''}`}>
        <table className="grid w" onKeyDown={onGridKeyDown}>
          <thead>
            <tr>
              <th className="lab">Día</th>
              {shown.map((d) => (
                <th key={d} className={d === todayCol ? 'nowh' : ''}>
                  {DAYS7[d]}
                  {wk && <small>{dShortDay(addDaysD(wk.mon, d))}</small>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {planSections(WEEKLY, doc.category, inUse).map((s) => {
              const ids = shownRows(doc, s, s.g ?? '', hasText);
              const collapsed = col.is(s.t);
              return (
                <SectionRows key={s.t}>
                  <SecRow s={s} span={span} collapsed={collapsed} onToggle={() => col.toggle(s.t)} />
                  {!collapsed &&
                    s.r
                      .filter((r) => ids.includes(r[0]))
                      .map((r) => (
                        <tr key={r[0]} className={s.c}>
                          <th className="lab" scope="row">
                            {r[1]}
                            {s.g && !ro && (
                              <button type="button" className="rowx no-print" aria-label={`Quitar la fila ${r[1]}`} title="Quitar fila" onClick={() => delRow(s.g!, r[0], `${r[0]}_`)}>
                                ×
                              </button>
                            )}
                          </th>
                          {shown.map((d) => (
                            <td key={d} data-d={d} className={tdCls(d)}>
                              <Cell k={`${r[0]}_${d}`} value={val(`${r[0]}_${d}`)} ro={ro} label={`${r[1]} · ${DAYS7[d]}`} placeholder={mobile ? 'Escribe aquí' : undefined} onChange={setCell} onFocus={focusCell} />
                            </td>
                          ))}
                        </tr>
                      ))}
                  {!collapsed && s.g && !ro && (
                    <AddRowLine
                      sec={s}
                      shownIds={ids}
                      span={span}
                      onAdd={(id) => addRow(s.g!, id)}
                      labelAdd={s.g === 'tec' ? 'Agregar fundamento' : 'Agregar sistema de juego'}
                      emptyText={s.g === 'tec' ? 'Todavía no agregaste ningún fundamento.' : 'Todavía no agregaste ninguno.'}
                    />
                  )}
                </SectionRows>
              );
            })}
          </tbody>
        </table>
      </div>
      {days && (shown.length < 7 || all) && (
        <p className="hint no-print" style={{ margin: '8px 0' }}>
          <button type="button" className="btn btn-secondary btn-md" onClick={() => setAll((a) => !a)}>
            {all ? 'Mostrar solo mis días de entrenamiento' : `Mostrar los ${7 - shown.length} días restantes`}
          </button>
        </p>
      )}
    </>
  );
}

// ---------------- Sesión ----------------

export interface SessionCellActions {
  draw(row: string): void;
  libPick(row: string): void;
  libSave(row: string): void;
  kinePick(row: string): void;
  /** Suma un ejercicio vacío al final del bloque. */
  another(block: string): void;
}

export function SessionGrid({ api, act }: { api: GridApi; act: SessionCellActions }) {
  const { doc, ro, setCell, addRow, delRow, focusCell } = api;
  const col = useCollapse();
  const mobile = useMedia('(max-width: 760px)');
  const val = (k: string) => doc.cells[k] ?? '';
  const has = (id: string) => Boolean(val(`${id}|m`).trim() || val(`${id}|t`).trim() || doc.draw[id]?.shapes.length);
  const m = dayMins(doc.cells);
  const av = availMin(doc);
  const span = 3;
  const SECS = sessionBlocks(doc);

  const row = (r: [string, string], cls: string, removable: string | null) => {
    const block = blockOf(r[0]);
    const kine = Boolean(KX[block]);
    const drawing = doc.draw[r[0]];
    // Después del último ejercicio del bloque se puede sumar otro, con sus minutos y su dibujo
    const more = !ro && !kine && has(r[0]) && blockRows(doc, block).at(-1) === r[0];
    return (
      <tr key={r[0]} className={cls}>
        <th className="lab" scope="row">
          {r[1]}
          {removable && !ro && (
            <button type="button" className="rowx no-print" aria-label={`Quitar la fila ${r[1]}`} title="Quitar fila" onClick={() => delRow(removable, r[0], `${r[0]}|`)}>
              ×
            </button>
          )}
        </th>
        <td className="n dsel" data-d={0}>
          <input
            type="number"
            min={0}
            step={5}
            inputMode="numeric"
            aria-label={`Minutos ${r[1]}`}
            placeholder="min"
            value={val(`${r[0]}|m`)}
            readOnly={ro}
            onChange={(e) => setCell(`${r[0]}|m`, e.target.value)}
          />
        </td>
        <td className="t dsel" data-d={0}>
          {MINI_SPEC[r[0]] && <p className="gspec">{MINI_SPEC[r[0]]}</p>}
          <Cell k={`${r[0]}|t`} value={val(`${r[0]}|t`)} ro={ro} label={`Ejercicio ${r[1]}`} placeholder={kine ? 'Escribe o elige los ejercicios' : (MINI_HINT[block] ?? 'Escribe aquí el ejercicio')} onChange={setCell} onFocus={focusCell} rows={2} />
          {!ro && (
            <div className="cellx no-print">
              {kine ? (
                <button type="button" className="dbtn" onClick={() => act.kinePick(r[0])}>
                  + Elegir ejercicios
                </button>
              ) : (
                <>
                  {!drawing?.shapes.length && (
                    <button type="button" className="dbtn" onClick={() => act.draw(r[0])}>
                      ✎ Dibujar
                    </button>
                  )}
                  <button type="button" className="dbtn" onClick={() => act.libPick(r[0])}>
                    <Library size={12} aria-hidden style={{ display: 'inline', verticalAlign: '-2px' }} /> Desde biblioteca
                  </button>
                  {(val(`${r[0]}|t`).trim() || drawing?.shapes.length) && (
                    <button type="button" className="dbtn" onClick={() => act.libSave(r[0])}>
                      <Upload size={12} aria-hidden style={{ display: 'inline', verticalAlign: '-2px' }} /> A la biblioteca
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {drawing?.shapes.length ? (
            <div className="cellx">
              <DrawThumb drawing={drawing} label={`Dibujo de ${r[1]}`} onClick={ro ? undefined : () => act.draw(r[0])} />
            </div>
          ) : null}
          {more && (
            <div className="cellx no-print">
              <button type="button" className="dbtn plus" onClick={() => act.another(block)}>
                + Otro ejercicio en este bloque
              </button>
            </div>
          )}
        </td>
      </tr>
    );
  };

  const groupRows = ({ k, rows, items, add }: (typeof SECS)[number], cls: string) => {
    return (
      <>
        {items.map((r) => row(r, cls === 'sec-tec' && blockOf(r[0]) === 'gym' ? 'sec-fis' : cls, `s_${k}`))}
        {!ro && (
          <AddRowLine
            sec={{ c: cls, r: rows }}
            shownIds={items.map((r) => blockOf(r[0]))}
            span={span}
            onAdd={(id) => addRow(`s_${k}`, id)}
            labelAdd={`Agregar ${add}`}
            emptyText="Todavía no agregaste ninguna fila."
          />
        )}
      </>
    );
  };

  const sumTxt = () => {
    if (!m.total) return '–';
    return (
      <>
        En cancha <b>{fmtMin(m.cancha)}</b> · Prep. física <b>{fmtMin(m.fisica)}</b> · Kinesiología <b>{fmtMin(m.kine)}</b> · Total <b>{fmtMin(m.total)}</b>
        {av && m.total > av ? (
          <span className="over">
            ⚠ Supera en {m.total - av} min el horario disponible ({fmtMin(av)})
          </span>
        ) : !av ? (
          <span className="hint"> · Indica hora de inicio y término para controlar la duración</span>
        ) : (
          <span className="okm"> · Dentro del horario ({fmtMin(av)})</span>
        )}
      </>
    );
  };

  const keys = [...SECS.map((s) => s.t), 'kin'];
  // En el celular y en Minivóley, kinesiología parte plegada mientras no tenga nada
  const kinFold = (mobile || isMini(doc.category)) && !KINE.some((k) => has(k[0]));
  return (
    <>
      {!mobile && <SecBar onAll={(v) => col.all(keys, v)} />}
      <div className={`wrap ${mobile ? 'cards' : ''}`}>
        <table className="grid s" onKeyDown={onGridKeyDown}>
          <thead>
            <tr>
              <th className="lab">Bloque</th>
              <th>Min</th>
              <th>Ejercicio</th>
            </tr>
          </thead>
          <tbody>
            {SECS.slice(0, 2).map((s) => (
              <SectionRows key={s.k}>
                <SecRow s={s} span={span} collapsed={col.is(s.t)} onToggle={() => col.toggle(s.t)} />
                {!col.is(s.t) && groupRows(s, s.c)}
              </SectionRows>
            ))}
            <tr className="total">
              <th className="lab" scope="row">
                Tiempo global de cancha
              </th>
              <td colSpan={2} className="dsel" data-d={0}>
                {fmtMin(m.cancha)}
              </td>
            </tr>
            <SecRow s={SECS[2]} span={span} collapsed={col.is(SECS[2].t)} onToggle={() => col.toggle(SECS[2].t)} />
            {!col.is(SECS[2].t) && groupRows(SECS[2], 'sec-tec')}
            <SecRow
              s={{
                t: isMini(doc.category) ? 'Prevención de lesiones, como juego (opcional)' : 'Kinesiología · prevención de lesiones (20 min al finalizar la sesión)',
                c: 'sec-kin',
              }}
              span={span}
              collapsed={col.is('kin', kinFold)}
              onToggle={() => col.toggle('kin', kinFold)}
            />
            {!col.is('kin', kinFold) && KINE.map((k) => row([k[0], k[1]], 'sec-kin', null))}
            <tr className="total day">
              <th className="lab" scope="row">
                Tiempo global del día
              </th>
              <td colSpan={2} className="dsel" data-d={0}>
                {fmtMin(m.total)}
              </td>
            </tr>
            <tr className="total sum">
              <th className="lab" scope="row">
                Resumen y horario
              </th>
              <td colSpan={2} className={`dsel ${av && m.total > av ? 'bad' : ''}`} data-d={0}>
                {sumTxt()}
              </td>
            </tr>
            <tr className="sec-gru">
              <th className="lab" scope="row">
                Recuperación
              </th>
              <td colSpan={2} className="dsel" data-d={0}>
                <Cell k="rec|t" value={val('rec|t')} ro={ro} label="Recuperación" placeholder="Escribe aquí" onChange={setCell} onFocus={focusCell} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

function DrawThumb({ drawing, label, onClick }: { drawing: Drawing; label: string; onClick?: () => void }) {
  if (!onClick)
    return (
      <div className="dthumb">
        <CourtThumb drawing={drawing} label={label} />
      </div>
    );
  return (
    <button type="button" className="dthumb" onClick={onClick} aria-label={`${label}. Editar`}>
      <CourtThumb drawing={drawing} label={label} />
    </button>
  );
}

// ---------------- Anual ----------------

export function AnnualGrid({ api, onPick }: { api: GridApi; onPick: (month: number, g: 'tec' | 'tac') => void }) {
  const { doc, ro, setCell, focusCell } = api;
  const months = Array.from({ length: 12 }, (_, i) => i);
  const nowM = new Date().getFullYear() === Number(doc.year) ? new Date().getMonth() : -1;
  const [sel, setSel] = useState(nowM >= 0 ? nowM : 0);
  const mobile = useMedia('(max-width: 760px)');
  const val = (k: string) => doc.cells[k] ?? '';
  return (
    <>
      <DayBar label="Mes" sel={sel} onSel={setSel} items={months.map((m) => ({ d: m, b: cap(MESES[m]).slice(0, 3) }))} />
      <div className={`wrap tall ${mobile ? 'cards' : ''}`}>
        <table className="grid a" onKeyDown={onGridKeyDown}>
          <thead>
            <tr>
              <th className="lab">Año {doc.year}</th>
              {months.map((m) => (
                <th key={m} className={m === nowM ? 'nowh' : ''}>
                  {cap(MESES[m]).slice(0, 3)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ANN.map(([id, label]) => {
              const cls = id === 'tec' || id === 'tac' ? 'sec-tac' : id === 'fis' ? 'sec-fis' : id === 'kine' ? 'sec-kin' : 'sec-tec';
              return (
                <tr key={id} className={cls}>
                  <th className="lab" scope="row">
                    {label}
                  </th>
                  {months.map((m) => (
                    <td key={m} data-d={m} className={`${m === nowM ? 'now ' : ''}${m === sel ? 'dsel' : ''}`}>
                      {id === 'tec' || id === 'tac' ? (
                        <div style={{ padding: '6px 8px' }}>
                          <div className="chips" style={{ marginBottom: 6 }}>
                            {(doc.annualObj?.[m]?.[id] ?? []).length ? (
                              doc.annualObj![m][id].map((x) => (
                                <span key={x} className="chip">
                                  {x}
                                </span>
                              ))
                            ) : (
                              <span className="hint">Sin objetivos elegidos</span>
                            )}
                          </div>
                          {!ro && (
                            <button type="button" className="btn btn-secondary btn-sm no-print" onClick={() => onPick(m, id)}>
                              Elegir
                            </button>
                          )}
                        </div>
                      ) : (
                        <Cell k={`${id}_${m}`} value={val(`${id}_${m}`)} ro={ro} label={`${label} · ${MESES[m]}`} placeholder={mobile ? 'Escribe aquí' : undefined} onChange={setCell} onFocus={focusCell} />
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
