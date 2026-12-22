import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useApp, useTeam } from '../data/store';
import {
  addDaysD,
  CAT_GROUPS,
  DAYS7,
  dShort,
  dShortDay,
  findYear,
  hasContent,
  kindLabel,
  monthLabel,
  monthWeeks,
  STATUS_LABEL,
  weekRange,
} from '../data/club';
import type { DocKind, PlanDoc } from '../data/types';
import { navigate } from '../lib/router';
import { useFeedback } from '../components/feedback';
import { HomeFrame } from './HomeFrame';
import { Dashboard } from './Dashboard';
import { usePlanActions } from './plan/actions';
import { TemplateChooser } from './plan/NewPlan';

const FOLDER = (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden>
    <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </svg>
);

/** "2 mensuales · 4 semanales · 9 sesiones" */
function countLabel(rows: Pick<PlanDoc, 'kind'>[]) {
  const c = { month: 0, week: 0, session: 0, year: 0 };
  rows.forEach((r) => c[r.kind]++);
  const out: string[] = [];
  if (c.year) out.push(`${c.year} ${c.year === 1 ? 'anual' : 'anuales'}`);
  if (c.month) out.push(`${c.month} ${c.month === 1 ? 'mensual' : 'mensuales'}`);
  if (c.week) out.push(`${c.week} ${c.week === 1 ? 'semanal' : 'semanales'}`);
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
    <HomeFrame section="" top={!ym && !atRoot ? <Dashboard /> : undefined}>
      <Gallery atRoot={atRoot} ym={ym} week={week} />
    </HomeFrame>
  );
}

function Gallery({ atRoot, ym, week }: { atRoot: boolean; ym: string | null; week: number | null }) {
  const { docs, category, myCats, setCategory, save, loaded } = useTeam();
  const { teams } = useApp();
  const { toast, confirm } = useFeedback();
  const { openOrCreate } = usePlanActions();
  const [tplFor, setTplFor] = useState<{ kind: DocKind; ym: string; w: number; d: number } | null>(null);
  const live = useMemo(() => docs.filter((p) => !p.trash && !p.tpl), [docs]);
  void teams;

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

  const crumb = (
    <nav className="hcrumb" aria-label="Ruta">
      <button type="button" onClick={() => navigate('carpetas')} aria-current={atRoot ? 'page' : undefined}>
        Mis planificaciones
      </button>
      {!atRoot && (
        <>
          <span>›</span>
          <button type="button" onClick={() => navigate('')} aria-current={ym === null ? 'page' : undefined}>
            {category || 'Sin categoría'}
          </button>
        </>
      )}
      {ym !== null && (
        <>
          <span>›</span>
          <button type="button" onClick={() => navigate(`mes/${ym}`)} aria-current={week === null ? 'page' : undefined}>
            {monthLabel(ym)}
          </button>
        </>
      )}
      {week !== null && (
        <>
          <span>›</span>
          <button type="button" aria-current="page">
            Semana {week}
          </button>
        </>
      )}
    </nav>
  );

  const chooser = <TemplateChooser target={tplFor} onClose={() => setTplFor(null)} />;

  // ---- Raíz: una carpeta por categoría ----
  if (atRoot) {
    const order = CAT_GROUPS.flatMap((g) => g[1]);
    const cats = [...myCats].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    return (
      <>
        {crumb}
        {!cats.length ? (
          <p className="hint hempty">Todavía no tienes categorías asignadas.</p>
        ) : (
          <div className="hgrid">
            {cats.map((c) => {
              const cur = c === category;
              const months = new Set(live.filter((r) => r.kind !== 'year').map((r) => r.month));
              const sub = cur ? (live.length ? `${months.size} ${months.size === 1 ? 'mes' : 'meses'} · ${live.length} ${live.length === 1 ? 'planificación' : 'planificaciones'}` : 'Vacía') : 'Abrir categoría';
              return (
                <button
                  key={c}
                  type="button"
                  className={`hfolder ${cur ? 'cur' : ''} ${cur && !live.length ? 'empty' : ''}`}
                  onClick={() => {
                    setCategory(c);
                    navigate('');
                  }}
                >
                  {FOLDER}
                  <b>{c}</b>
                  <span>{sub}</span>
                </button>
              );
            })}
          </div>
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

  // ---- Categoría: plan anual y meses ----
  if (ym === null) {
    const years = live.filter((r) => r.kind === 'year').sort((a, b) => b.year.localeCompare(a.year));
    const yn = String(new Date().getFullYear());
    const months = new Map<string, PlanDoc[]>();
    live.filter((r) => r.kind !== 'year').forEach((r) => months.set(r.month, [...(months.get(r.month) ?? []), r]));
    const keys = [...months.keys()].sort((a, b) => (!a ? 1 : !b ? -1 : b.localeCompare(a)));
    return (
      <>
        {crumb}
        <h3 className="hsec">Planificación anual</h3>
        <div className="hgrid">
          {years.map((r) => (
            <DocCard key={r.id} r={r} onDelete={() => toTrash([r.id], `«${r.name}»`)} />
          ))}
          {!findYear(live, category, yn) && <AddCard label={`Crear plan anual ${yn}`} onClick={() => create('year', `${yn}-01`)} />}
        </div>
        <h3 className="hsec">Meses</h3>
        {!keys.length ? (
          <p className="hint hempty">Esta categoría todavía no tiene planificaciones mensuales. Crea la primera con el botón naranjo.</p>
        ) : (
          <div className="hgrid">
            {keys.map((m) => (
              <FolderCard
                key={m}
                title={monthLabel(m)}
                sub={countLabel(months.get(m)!)}
                onOpen={() => navigate(`mes/${m}`)}
                onDelete={async () => {
                  const list = months.get(m)!;
                  if (
                    await confirm({
                      title: 'Eliminar carpeta',
                      text: `Se mueve a la papelera la carpeta «${monthLabel(m)}» con ${list.length} ${list.length === 1 ? 'planificación' : 'planificaciones'}. Puedes recuperarlas desde la Papelera.`,
                      confirmLabel: 'Mover a la papelera',
                      danger: true,
                    })
                  )
                    toTrash(
                      list.map((x) => x.id),
                      `«${monthLabel(m)}»`,
                    );
                }}
              />
            ))}
          </div>
        )}
        {chooser}
      </>
    );
  }

  const inMonth = live.filter((r) => r.kind !== 'year' && r.month === ym);

  // ---- Mes: mensual y semanas ----
  if (week === null) {
    const md = inMonth.filter((r) => r.kind === 'month');
    const ws = monthWeeks(ym);
    let maxW = ws.length;
    inMonth.forEach((r) => (maxW = Math.max(maxW, r.week)));
    return (
      <>
        {crumb}
        <h3 className="hsec">Planificación mensual</h3>
        <div className="hgrid">
          {md.map((r) => (
            <DocCard key={r.id} r={r} onDelete={() => toTrash([r.id], `«${r.name}»`)} />
          ))}
          {!md.length && <AddCard label={`Crear mensual de ${monthLabel(ym)}`} onClick={() => create('month', ym)} />}
        </div>
        <h3 className="hsec">Semanas</h3>
        <div className="hgrid">
          {Array.from({ length: maxW }, (_, i) => i + 1).map((n) => {
            const sub = inMonth.filter((r) => r.week === n);
            const w = ws[n - 1];
            return (
              <FolderCard
                key={n}
                title={`Semana ${n}`}
                sub={`${w ? `${weekRange(w)} · ` : ''}${countLabel(sub)}`}
                empty={!sub.length}
                onOpen={() => navigate(`mes/${ym}/${n}`)}
                onDelete={
                  sub.length
                    ? () =>
                        toTrash(
                          sub.map((x) => x.id),
                          `«Semana ${n}»`,
                        )
                    : undefined
                }
              />
            );
          })}
        </div>
        {chooser}
      </>
    );
  }

  // ---- Semana: semanal y sesiones ----
  const inWeek = inMonth.filter((r) => r.week === week);
  const wk = monthWeeks(ym)[week - 1];
  const wd = inWeek.filter((r) => r.kind === 'week');
  return (
    <>
      {crumb}
      <h3 className="hsec">Planificación semanal</h3>
      <div className="hgrid">
        {wd.map((r) => (
          <DocCard key={r.id} r={r} onDelete={() => toTrash([r.id], `«${r.name}»`)} />
        ))}
        {!wd.length && <AddCard label={`Crear semanal · Semana ${week}`} onClick={() => create('week', ym, week)} />}
      </div>
      <h3 className="hsec">Sesiones diarias</h3>
      <div className="hgrid">
        {DAYS7.map((dn, d) => {
          const ss = inWeek.filter((r) => r.kind === 'session' && r.day === d);
          if (ss.length) return ss.map((r) => <DocCard key={r.id} r={r} onDelete={() => toTrash([r.id], `«${r.name}»`)} />);
          return <AddCard key={d} label={`Crear sesión · ${dn}${wk ? ` ${dShortDay(addDaysD(wk.mon, d))}` : ''}`} onClick={() => create('session', ym, week, d)} />;
        })}
      </div>
      {chooser}
    </>
  );
}

export function DocCard({ r, onDelete }: { r: PlanDoc; onDelete?: () => void }) {
  const fotos = 0;
  void fotos;
  return (
    <div className="hcw">
      <button type="button" className="hcard" onClick={() => navigate(`p/${r.id}`)}>
        <span className="hc-tags">
          <span className="hc-cat">{kindLabel(r)}</span>
          {r.status !== 'borrador' && <StatusBadge status={r.status} />}
          {r.eval?.done && <span className="chip ok">Evaluada</span>}
        </span>
        <b className="hc-name">{r.name || 'Sin nombre'}</b>
        <span className="hc-meta">{r.coach || 'Sin entrenador'}</span>
        <span className="hc-foot">
          Actualizada {dShort(r.updatedAt)}
          {!hasContent(r) ? ' · vacía' : ''}
        </span>
      </button>
      {onDelete && (
        <button type="button" className="hcdel" onClick={onDelete} aria-label={`Eliminar ${r.name || 'planificación'}`} title="Eliminar">
          <Trash2 size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}

function FolderCard({ title, sub, empty, onOpen, onDelete }: { title: string; sub: string; empty?: boolean; onOpen: () => void; onDelete?: () => void }) {
  return (
    <div className="hcw">
      <button type="button" className={`hfolder ${empty ? 'empty' : ''}`} onClick={onOpen}>
        {FOLDER}
        <b>{title}</b>
        <span>{sub}</span>
      </button>
      {onDelete && (
        <button type="button" className="hcdel" onClick={onDelete} aria-label={`Eliminar carpeta ${title}`} title="Eliminar carpeta">
          <Trash2 size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}

function AddCard({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="hcard add" onClick={onClick}>
      <span className="plus">+</span>
      <b>{label}</b>
    </button>
  );
}
