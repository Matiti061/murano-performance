import { useEffect, useState } from 'react';
import { CalendarDays, CalendarRange, Clock3, Rows3 } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui';
import { useTeam } from '../../data/store';
import { DAYS7, monthWeeks, weekInfo, weekRange, ymNow } from '../../data/club';
import type { DocKind } from '../../data/types';
import { usePlanActions } from './actions';

/** Hoja "Nueva planificación": elegir el nivel. */
export function NewPlanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [kind, setKind] = useState<DocKind | null>(null);
  const items: [DocKind, typeof CalendarDays, string, string][] = [
    ['month', CalendarDays, 'Mensual', 'Objetivos y semanas del mes'],
    ['week', Rows3, 'Semanal', 'Los días de entrenamiento de una semana'],
    ['session', Clock3, 'Sesión', 'La práctica de un día'],
    ['year', CalendarRange, 'Plan anual', 'Objetivos de cada mes del año'],
  ];
  return (
    <>
      <Modal open={open} onClose={onClose} title="Nueva planificación" size="sm">
        <p className="hint" style={{ marginBottom: 10 }}>
          ¿Qué quieres planificar?
        </p>
        <div className="bsh">
          {items.map(([k, Icon, t, d]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                onClose();
                setKind(k);
              }}
            >
              <Icon size={28} aria-hidden />
              <div>
                <b>{t}</b>
                <span>{d}</span>
              </div>
            </button>
          ))}
        </div>
      </Modal>
      <NewPlanDialog kind={kind} onClose={() => setKind(null)} />
    </>
  );
}

/** Diálogo para crear una planificación: categoría, mes, semana y día. */
export function NewPlanDialog({
  kind,
  onClose,
  initial,
}: {
  kind: DocKind | null;
  onClose: () => void;
  initial?: { ym?: string; w?: number; d?: number };
}) {
  const { myCats, category, setCategory } = useTeam();
  const { openOrCreate } = usePlanActions();
  const [ym, setYm] = useState(ymNow());
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [w, setW] = useState(1);
  const [d, setD] = useState(0);
  const [err, setErr] = useState('');
  const [tplFor, setTplFor] = useState<{ kind: DocKind; ym: string; w: number; d: number } | null>(null);

  useEffect(() => {
    if (!kind) return;
    const now = weekInfo(new Date());
    setYm(initial?.ym ?? now.ym);
    setW(initial?.w ?? now.n);
    setD(initial?.d ?? now.weekday);
    setErr('');
  }, [kind, initial?.ym, initial?.w, initial?.d]);

  const weeks = monthWeeks(ym);
  const title = kind === 'month' ? 'Nueva planificación mensual' : kind === 'week' ? 'Nueva planificación semanal' : kind === 'session' ? 'Nueva sesión' : 'Nuevo plan anual';

  const ok = () => {
    if (!kind) return;
    if (!category) return setErr('Elige la categoría.');
    if (kind !== 'year' && !/^\d{4}-\d{2}$/.test(ym)) return setErr('Elige el mes.');
    if ((kind === 'week' || kind === 'session') && !weeks.some((x) => x.n === w)) return setErr('Elige la semana.');
    const target = kind === 'year' ? `${year}-01` : ym;
    const r = openOrCreate(kind, target, kind === 'week' || kind === 'session' ? w : 0, kind === 'session' ? d : -1);
    if (r === 'tpl') setTplFor({ kind, ym: target, w: kind === 'week' || kind === 'session' ? w : 0, d: kind === 'session' ? d : -1 });
    onClose();
  };

  return (
    <>
      <Modal
        open={Boolean(kind)}
        onClose={onClose}
        title={title}
        size="sm"
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button variant="accent" onClick={ok}>
              Crear
            </Button>
          </>
        }
      >
        {kind === 'month' && <p className="hint">Primero la mensual. Desde ahí creas las semanas y, desde cada semana, las sesiones diarias.</p>}
        <div className="stack" style={{ marginTop: 10 }}>
          <label className="fld">
            Categoría
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {!category && <option value="">Elegir categoría…</option>}
              {myCats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {kind === 'year' ? (
            <label className="fld">
              Año
              <input type="number" min={2000} max={2100} value={year} onChange={(e) => setYear(e.target.value)} />
            </label>
          ) : (
            <label className="fld">
              Mes
              <input type="month" value={ym} onChange={(e) => setYm(e.target.value)} />
            </label>
          )}
          {(kind === 'week' || kind === 'session') && (
            <label className="fld">
              Semana
              <select value={w} onChange={(e) => setW(Number(e.target.value))}>
                {weeks.map((x) => (
                  <option key={x.n} value={x.n}>
                    Semana {x.n} · {weekRange(x)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === 'session' && (
            <label className="fld">
              Día
              <select value={d} onChange={(e) => setD(Number(e.target.value))}>
                {DAYS7.map((x, i) => (
                  <option key={x} value={i}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          )}
          {err && (
            <p className="form-error" role="alert">
              {err}
            </p>
          )}
        </div>
      </Modal>
      <TemplateChooser target={tplFor} onClose={() => setTplFor(null)} />
    </>
  );
}

/** Crear en blanco o desde una plantilla guardada. */
export function TemplateChooser({ target, onClose }: { target: { kind: DocKind; ym: string; w: number; d: number } | null; onClose: () => void }) {
  const { create, templates } = usePlanActions();
  const { remove } = useTeam();
  const list = target ? templates(target.kind) : [];
  const label = target ? { month: 'mensual', week: 'semanal', session: 'sesión', year: 'plan anual' }[target.kind] : '';
  return (
    <Modal open={Boolean(target)} onClose={onClose} title={`Crear ${label}`} size="sm" footer={<Button onClick={onClose}>Cancelar</Button>}>
      <p className="hint">Parte en blanco o desde una de tus plantillas.</p>
      <div className="stack" style={{ marginTop: 10 }}>
        <Button
          variant="accent"
          block
          onClick={() => {
            if (target) create(target.kind, target.ym, target.w, target.d);
            onClose();
          }}
        >
          En blanco
        </Button>
        {list.map((t) => (
          <div key={t.id} style={{ display: 'flex', gap: 6 }}>
            <Button
              style={{ flex: 1, justifyContent: 'flex-start' }}
              onClick={() => {
                if (target) create(target.kind, target.ym, target.w, target.d, t.id);
                onClose();
              }}
            >
              {t.name}
            </Button>
            <Button variant="danger" size="md" onClick={() => remove('docs', t.id)} aria-label={`Quitar ${t.name}`}>
              Quitar
            </Button>
          </div>
        ))}
      </div>
    </Modal>
  );
}
