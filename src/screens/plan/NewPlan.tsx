import { lazy, Suspense, useEffect, useState } from 'react';
import { CalendarDays, CalendarPlus, ClipboardList, Clock3, type LucideIcon } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui';
import { useTeam } from '../../data/store';
import { blankEvent, DAYS7, monthWeeks, weekInfo, weekRange, ymNow } from '../../data/club';
import type { ClubEvent, DocKind, PlanDoc } from '../../data/types';
import { useFeedback } from '../../components/feedback';
import { navigate } from '../../lib/router';
import { todayISO } from '../../lib/util';
import { usePlanActions } from './actions';

const NewMatchDialog = lazy(() => import('../matches/NewMatch').then((m) => ({ default: m.NewMatchDialog })));
const EventDialog = lazy(() => import('../EventDialog').then((m) => ({ default: m.EventDialog })));

type NewItem = 'month' | 'session' | 'match' | 'event';

/** Hoja «+ Nueva»: qué se va a crear. */
export function NewPlanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { category, staff } = useTeam();
  const { toast } = useFeedback();
  const [kind, setKind] = useState<DocKind | null>(null);
  const [match, setMatch] = useState(false);
  const [event, setEvent] = useState<ClubEvent | null>(null);
  const items: [NewItem, LucideIcon, string, string][] = [
    ['session', Clock3, 'Sesión', 'La práctica de un día'],
    ['month', CalendarDays, 'Mensual', 'Objetivos y semanas del mes'],
    ['match', ClipboardList, 'Partido', 'Plan de juego contra un rival'],
    ['event', CalendarPlus, 'Evento', 'Campeonato, reunión u otra fecha del calendario'],
  ];
  const pick = (k: NewItem) => {
    onClose();
    if (k === 'match') setMatch(true);
    else if (k === 'event')
      setEvent({ ...blankEvent(todayISO(), staff ? '' : category), type: 'campeonato' });
    else setKind(k);
  };
  return (
    <>
      <Modal open={open} onClose={onClose} title="¿Qué quieres crear?" size="sm">
        <div className="bsh">
          {items.map(([k, Icon, t, d]) => (
            <button key={k} type="button" disabled={k === 'match' && !category} onClick={() => pick(k)}>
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
      <Suspense fallback={null}>
        {match && <NewMatchDialog open onClose={() => setMatch(false)} />}
        {event && (
          <EventDialog
            ev={event}
            onClose={() => setEvent(null)}
            onSaved={() => toast('Evento guardado en el calendario', 'success', { label: 'Ver', run: () => navigate('calendario') })}
          />
        )}
      </Suspense>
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
  const title = kind === 'session' ? 'Nueva sesión' : 'Nueva planificación mensual';

  const ok = () => {
    if (!kind) return;
    if (!category) return setErr('Elige la categoría.');
    if (!/^\d{4}-\d{2}$/.test(ym)) return setErr('Elige el mes.');
    if (kind === 'session' && !weeks.some((x) => x.n === w)) return setErr('Elige la semana.');
    const slot = kind === 'session' ? { w, d } : { w: 0, d: -1 };
    const r = openOrCreate(kind, ym, slot.w, slot.d);
    if (r === 'tpl') setTplFor({ kind, ym, ...slot });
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
        {kind === 'month' && <p className="hint">Primero la mensual. Desde ahí creas la sesión de cada día.</p>}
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
          <label className="fld">
            Mes
            <input type="month" value={ym} onChange={(e) => setYm(e.target.value)} />
          </label>
          {kind === 'session' && (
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
  const { remove, canRemove, save } = useTeam();
  const { toast, confirm } = useFeedback();
  const drop = async (t: PlanDoc) => {
    if (!(await confirm({ title: 'Eliminar plantilla', text: `«${t.name}» se borra. Las planificaciones que creaste con ella no cambian.`, confirmLabel: 'Eliminar plantilla', danger: true }))) return;
    remove('docs', t.id);
    toast('Plantilla eliminada', 'info', { label: 'Deshacer', run: () => save('docs', t) });
  };
  const list = target ? templates(target.kind) : [];
  const label = target ? { month: 'mensual', week: 'semanal', session: 'sesión', year: 'plan anual', match: 'plan de juego' }[target.kind] : '';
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
            {canRemove(t) && (
              <Button variant="danger" size="md" onClick={() => void drop(t)} aria-label={`Eliminar ${t.name}`}>
                Eliminar
              </Button>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
}
