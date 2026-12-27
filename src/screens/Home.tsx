import { useMemo, useState, type ReactNode } from 'react';
import { CalendarDays, ChevronRight, MoreVertical, Repeat, Trash2, type LucideIcon } from 'lucide-react';
import { useTeam } from '../data/store';
import {
  addDaysD,
  CAT_GROUPS,
  DAYS7,
  dayMins,
  hasContent,
  inUse,
  isoDate,
  MES3,
  monthLabel,
  monthWeeks,
  nextSession,
  sessionName,
  STATUS_LABEL,
  weekRange,
} from '../data/club';
import { repeatInfo, trainSteps } from '../data/steps';
import type { DocKind, PlanDoc } from '../data/types';
import { navigate } from '../lib/router';
import { plural, todayISO } from '../lib/util';
import { useFeedback } from '../components/feedback';
import { Modal } from '../components/Modal';
import { HomeFrame } from './HomeFrame';
import { Dashboard } from './Dashboard';
import { usePlanActions } from './plan/actions';
import { TemplateChooser } from './plan/NewPlan';

/** "1 mensual · 9 sesiones" */
function countLabel(rows: Pick<PlanDoc, 'kind'>[]) {
  const c = { month: 0, week: 0, session: 0, year: 0, match: 0 };
  rows.forEach((r) => c[r.kind]++);
  const out: string[] = [];
  if (c.month) out.push(`${c.month} ${c.month === 1 ? 'mensual' : 'mensuales'}`);
  if (c.session) out.push(`${c.session} ${c.session === 1 ? 'sesión' : 'sesiones'}`);
  return out.join(' · ') || 'Vacía';
}

export function StatusBadge({ status }: { status: PlanDoc['status'] }) {
  return <span className={`stb st-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function Home({ route }: { route: string[] }) {
  const atRoot = route[0] === 'carpetas';
  const ym = route[0] === 'mes' ? (route[1] ?? '') : null;
  const week = route[0] === 'mes' && route[2] ? Number(route[2]) : null;
  return (
    <HomeFrame section="" bento={!ym && !atRoot} top={!ym && !atRoot ? <Dashboard /> : undefined}>
      <Gallery atRoot={atRoot} ym={ym} week={week} />
    </HomeFrame>
  );
}

function Gallery({ atRoot, ym, week }: { atRoot: boolean; ym: string | null; week: number | null }) {
  const { docs, category, myCats, setCategory, save, loaded, canRemove } = useTeam();
  const { toast, confirm } = useFeedback();
  const { openOrCreate, repeatOn } = usePlanActions();
  const [tplFor, setTplFor] = useState<{ kind: DocKind; ym: string; w: number; d: number } | null>(null);
  const live = useMemo(() => docs.filter((p) => !p.trash && !p.tpl && inUse(p)), [docs]);
  const [menu, setMenu] = useState<Menu | null>(null);
  const today = todayISO();

  const toTrash = (ids: string[], label: string) => {
    const now = Date.now();
    const list = docs.filter((p) => ids.includes(p.id));
    list.forEach((p) => save('docs', { ...p, trash: now }));
    toast(`${label} se movió a la papelera`, 'info', {
      label: 'Deshacer',
      run: () => list.forEach((p) => save('docs', { ...p, trash: 0 })),
    });
  };

  const create = (kind: DocKind, cym: string, w = 0, d = -1) => {
    const r = openOrCreate(kind, cym, w, d);
    if (r === 'tpl') setTplFor({ kind, ym: cym, w, d });
  };

  const repeat = (r: PlanDoc) => {
    const next = repeatInfo(r, today);
    if (!next) return;
    const busy = repeatOn(r, next.date);
    if (busy) toast(`El ${next.label} ya tiene una sesión. No se copió nada.`, 'info', { label: 'Abrirla', run: () => navigate(`p/${busy.id}`) });
    else toast(`Copia lista para el ${next.label}. La original no cambia.`, 'success');
  };

  const drop = (label: string, run: () => void): MenuItem => ({ icon: Trash2, title: 'Eliminar', text: label, danger: true, run });
  const docMenu = (r: PlanDoc, title: string): (() => void) | undefined => {
    const next = repeatInfo(r, today);
    const items = [
      ...(next ? [{ icon: Repeat, title: next.title, text: `Copia para el ${next.label}`, run: () => repeat(r) }] : []),
      ...(canRemove(r) ? [drop('Se mueve a la papelera', () => toTrash([r.id], `«${r.name || title}»`))] : []),
    ];
    return items.length ? () => setMenu({ title, items }) : undefined;
  };

  /** Solo los niveles de arriba: el actual ya va en el título. */
  const crumb = (
    <nav className="hcrumb" aria-label="Ruta">
      <button type="button" onClick={() => navigate('carpetas')}>
        Categorías
      </button>
      {ym !== null && (
        <>
          <span>›</span>
          <button type="button" onClick={() => navigate('')}>
            {category || 'Sin categoría'}
          </button>
        </>
      )}
      {ym !== null && week !== null && (
        <>
          <span>›</span>
          <button type="button" onClick={() => navigate(`mes/${ym}`)}>
            {monthLabel(ym)}
          </button>
        </>
      )}
    </nav>
  );

  const extras = (
    <>
      <TemplateChooser target={tplFor} onClose={() => setTplFor(null)} />
      <Modal open={Boolean(menu)} onClose={() => setMenu(null)} title={menu?.title ?? ''} size="sm">
        <div className="bsh sm">
          {menu?.items.map(({ icon: Icon, title, text, danger, run }) => (
            <button
              key={title}
              type="button"
              className={danger ? 'is-bad' : undefined}
              onClick={() => {
                setMenu(null);
                run();
              }}
            >
              <Icon size={24} aria-hidden />
              <div>
                <b>{title}</b>
                <span>{text}</span>
              </div>
            </button>
          ))}
        </div>
      </Modal>
    </>
  );

  // ---- Categorías: la actual arriba y las demás por edad ----
  if (atRoot) {
    const known = CAT_GROUPS.flatMap((g) => g[1]);
    const groups = [...CAT_GROUPS.map(([g, list]) => [g, list.filter((c) => myCats.includes(c))] as const), ['Otras', myCats.filter((c) => !known.includes(c))] as const].filter(
      (g) => g[1].length,
    );
    const months = new Set(live.map((r) => r.month)).size;
    const next = nextSession(docs, today);
    const open = (c: string) => {
      setCategory(c);
      navigate('');
    };
    return (
      <>
        <div className="sech">
          <h1>Planificaciones</h1>
        </div>
        {!myCats.length && <p className="hint hempty">Todavía no tienes categorías asignadas.</p>}
        {category && myCats.includes(category) && (
          <div className="plist one">
            <Row
              now
              title={category}
              sub={loaded ? (live.length ? `${plural(months, 'mes', 'meses')} · ${plural(live.length, 'planificación', 'planificaciones')}` : 'Todavía sin planificaciones') : 'Cargando…'}
              note={next && `Próxima: ${next.name}${next.tStart ? ` · ${next.tStart}` : ''}`}
              tags={<span className="chip">Estás aquí</span>}
              onOpen={() => open(category)}
            />
          </div>
        )}
        {myCats.length > 1 && (
          <>
            <h2 className="hsec">Cambiar de categoría</h2>
            <div className="pcats">
              {groups.map(([g, list]) => (
                <div key={g} role="group" aria-label={g}>
                  <b>{g === 'Minivoley' ? 'Mini' : g}</b>
                  <span>
                    {list.map((c) => (
                      <button key={c} type="button" aria-label={c} aria-current={c === category ? 'true' : undefined} onClick={() => open(c)}>
                        {c.startsWith(`${g} `) ? c.slice(g.length + 1) : c}
                      </button>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </>
    );
  }

  if (!category) return crumb;
  if (!loaded) return (
    <>
      {crumb}
      <p className="hint">Cargando planificaciones…</p>
    </>
  );

  // ---- Categoría: meses ----
  if (ym === null) {
    const months = new Map<string, PlanDoc[]>();
    live.forEach((r) => months.set(r.month, [...(months.get(r.month) ?? []), r]));
    const keys = [...months.keys()].sort((a, b) => (!a ? 1 : !b ? -1 : b.localeCompare(a)));
    return (
      <>
        <div className="sech">
          <h2>
            Planificaciones <small>{category}</small>
          </h2>
          {myCats.length > 1 && (
            <button type="button" className="link" onClick={() => navigate('carpetas')}>
              Cambiar categoría
            </button>
          )}
        </div>
        {!keys.length ? (
          <p className="hint hempty">Esta categoría todavía no tiene planificaciones. Crea la primera con el botón naranjo.</p>
        ) : (
          <div className="plist">
            {keys.map((m) => {
              const all = months.get(m)!;
              const mine = all.filter(canRemove);
              const others = all.length - mine.length;
              const label = monthLabel(m);
              const ev = all.filter((r) => r.eval?.done).length;
              const remove = async () => {
                if (
                  await confirm({
                    title: `Eliminar ${label}`,
                    text: `Se mueve a la papelera el mes completo, con ${plural(mine.length, 'planificación', 'planificaciones')}. Puedes recuperarlas desde la Papelera.${others ? ` Las de otros entrenadores (${others}) no se tocan.` : ''}`,
                    confirmLabel: 'Mover a la papelera',
                    danger: true,
                  })
                )
                  toTrash(
                    mine.map((x) => x.id),
                    `«${label}»`,
                  );
              };
              return (
                <Row
                  key={m}
                  now={m === today.slice(0, 7)}
                  title={label}
                  sub={`${countLabel(all)}${ev ? ` · ${plural(ev, 'evaluada', 'evaluadas')}` : ''}`}
                  onOpen={() => navigate(`mes/${m}`)}
                  onMenu={mine.length ? () => setMenu({ title: label, items: [drop('El mes completo, a la papelera', () => void remove())] }) : undefined}
                />
              );
            })}
          </div>
        )}
        {extras}
      </>
    );
  }

  const inMonth = live.filter((r) => r.month === ym);

  // ---- Mes: mensual y semanas ----
  if (week === null) {
    const md = inMonth.filter((r) => r.kind === 'month');
    const ws = monthWeeks(ym);
    let maxW = ws.length;
    inMonth.forEach((r) => (maxW = Math.max(maxW, r.week)));
    return (
      <>
        {crumb}
        <div className="sech">
          <h1>{monthLabel(ym)}</h1>
        </div>
        <div className="plist one">
          {md.map((r) => {
            const goals = [...r.obj.tec, ...r.obj.tac, r.obj.text.trim()].filter(Boolean);
            return (
              <Row
                key={r.id}
                lead={<CalendarDays size={22} aria-hidden />}
                title="Planificación mensual"
                sub={goals.length ? goals.join(' · ') : hasContent(r) ? 'Sin objetivos escritos' : 'Todavía vacía'}
                tags={<Tags r={r} />}
                onOpen={() => navigate(`p/${r.id}`)}
                onMenu={docMenu(r, 'Planificación mensual')}
              />
            );
          })}
          {!md.length && <AddRow label="Crear la planificación mensual" onClick={() => create('month', ym)} />}
        </div>
        <h2 className="hsec">Semanas</h2>
        <div className="plist">
          {Array.from({ length: maxW }, (_, i) => i + 1).map((n) => {
            const sub = inMonth.filter((r) => r.week === n);
            const own = sub.filter(canRemove);
            const ses = sub.filter((r) => r.kind === 'session');
            const w = ws[n - 1];
            const count = ses.length ? plural(ses.length, 'sesión', 'sesiones') : 'sin sesiones';
            return (
              <Row
                key={n}
                now={Boolean(w && isoDate(w.mon) <= today && isoDate(w.sun) >= today)}
                title={`Semana ${n}`}
                sub={w ? weekRange(w) : ''}
                label={`Semana ${n}${w ? `, ${weekRange(w)}` : ''}, ${count}`}
                side={
                  <span className="wdots" title={count}>
                    {DAYS7.map((dn, d) => (
                      <i key={dn} className={ses.some((r) => r.day === d) ? 'on' : undefined}>
                        {dn[0]}
                      </i>
                    ))}
                  </span>
                }
                onOpen={() => navigate(`mes/${ym}/${n}`)}
                onMenu={
                  own.length
                    ? () =>
                        setMenu({
                          title: `Semana ${n}`,
                          items: [
                            drop(`${plural(own.length, 'sesión', 'sesiones')} a la papelera`, () =>
                              toTrash(
                                own.map((x) => x.id),
                                own.length === sub.length ? `«Semana ${n}»` : `Lo tuyo de la semana ${n}`,
                              ),
                            ),
                          ],
                        })
                    : undefined
                }
              />
            );
          })}
        </div>
        {extras}
      </>
    );
  }

  // ---- Semana: una fila por día ----
  const inWeek = inMonth.filter((r) => r.week === week);
  const wk = monthWeeks(ym)[week - 1];
  const rows = DAYS7.flatMap((dn, d) => {
    const date = wk ? addDaysD(wk.mon, d) : null;
    const now = Boolean(date && isoDate(date) === today);
    const lead = (
      <span className="pday">
        <small>{dn.slice(0, 3)}</small>
        {date && <b>{date.getDate()}</b>}
      </span>
    );
    const when = `${dn}${date ? ` ${date.getDate()} ${MES3[date.getMonth()]}` : ''}`;
    const ss = inWeek.filter((r) => r.kind === 'session' && r.day === d);
    if (!ss.length) return [<AddRow key={d} now={now} lead={lead} label="Crear sesión" aria={`Crear sesión, ${when}`} onClick={() => create('session', ym, week, d)} />];
    return ss.map((r) => {
      const steps = trainSteps(r);
      const names = steps.map((x) => x.title).join(' · ');
      const own = r.name && r.name !== sessionName(r.month, r.week, r.day) ? r.name : '';
      const min = dayMins(r.cells).total;
      const title = own || names || (hasContent(r) ? 'Solo con objetivos' : 'Sin ejercicios todavía');
      return (
        <Row
          key={r.id}
          now={now}
          lead={lead}
          title={title}
          dim={!steps.length && !own}
          sub={[r.tStart, min ? `${min} min` : '', steps.length ? plural(steps.length, 'ejercicio', 'ejercicios') : '', r.coach].filter(Boolean).join(' · ')}
          note={own && names}
          label={`${when}: ${title}`}
          tags={<Tags r={r} />}
          onOpen={() => navigate(`p/${r.id}`)}
          onMenu={docMenu(r, when)}
        />
      );
    });
  });
  return (
    <>
      {crumb}
      <div className="sech">
        <h1>
          Semana {week}
          {wk && <small>{weekRange(wk)}</small>}
        </h1>
      </div>
      <div className="plist days" style={{ gridTemplateRows: `repeat(${Math.ceil(rows.length / 2)}, auto)` }}>
        {rows}
      </div>
      {extras}
    </>
  );
}

interface MenuItem {
  icon: LucideIcon;
  title: string;
  text: string;
  danger?: boolean;
  run: () => void;
}
interface Menu {
  title: string;
  items: MenuItem[];
}

/** Estado de una planificación, solo cuando dice algo: el borrador es lo normal. */
function Tags({ r }: { r: PlanDoc }) {
  if (r.status === 'borrador' && !r.eval?.done) return null;
  return (
    <>
      {r.status !== 'borrador' && <StatusBadge status={r.status} />}
      {r.eval?.done && <span className="chip ok">Evaluada</span>}
    </>
  );
}

/** Fila de una lista: se toca para abrir; lo demás (repetir, eliminar) queda en ⋮. */
function Row({
  lead,
  title,
  sub,
  note,
  label,
  tags,
  side,
  now,
  dim,
  onOpen,
  onMenu,
}: {
  lead?: ReactNode;
  title: string;
  sub?: string;
  note?: string | false;
  label?: string;
  tags?: ReactNode;
  side?: ReactNode;
  now?: boolean;
  dim?: boolean;
  onOpen: () => void;
  onMenu?: () => void;
}) {
  return (
    <div className={`prow ${now ? 'now' : ''} ${dim ? 'dim' : ''} ${onMenu ? '' : 'plain'}`}>
      <button type="button" className="prow-go" aria-label={label} onClick={onOpen}>
        {lead && <span className="prow-lead">{lead}</span>}
        <span className="prow-txt">
          <b>{title}</b>
          {sub && <small>{sub}</small>}
          {note && <small className="note">{note}</small>}
          {tags && <span className="prow-tags">{tags}</span>}
        </span>
        {side}
        {!onMenu && <ChevronRight size={18} className="prow-chev" aria-hidden />}
      </button>
      {onMenu && (
        <button type="button" className="prow-menu" onClick={onMenu} aria-haspopup="dialog" aria-label={`Opciones de ${label ?? title}`}>
          <MoreVertical size={20} aria-hidden />
        </button>
      )}
    </div>
  );
}

function AddRow({ lead, label, aria, now, onClick }: { lead?: ReactNode; label: string; aria?: string; now?: boolean; onClick: () => void }) {
  return (
    <div className={`prow add ${now ? 'now' : ''}`}>
      <button type="button" className="prow-go" aria-label={aria} onClick={onClick}>
        {lead && <span className="prow-lead">{lead}</span>}
        <span className="prow-new">+ {label}</span>
      </button>
    </div>
  );
}
