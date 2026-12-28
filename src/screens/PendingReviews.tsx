import { useState } from 'react';
import { ChevronRight, ClipboardCheck } from 'lucide-react';
import { useTeam } from '../data/store';
import { dShort, monthLabel } from '../data/club';
import type { PlanDoc } from '../data/types';
import { navigate } from '../lib/router';
import { StatusBadge } from './Home';

const SHOWN = 4;

/** En el inicio: las planificaciones de cualquier categoría que esperan algo de quien está mirando. */
export function PendingReviews() {
  const { pending, members, setCategory } = useTeam();
  const [all, setAll] = useState(false);
  if (!pending.length) return null;
  const fix = pending.filter((p) => p.status === 'requiere_modificaciones');
  const check = pending.filter((p) => p.status !== 'requiere_modificaciones');
  const open = (p: PlanDoc) => {
    setCategory(p.category);
    navigate(`p/${p.id}`);
  };
  const block = (title: string, list: PlanDoc[]) =>
    list.length > 0 && (
      <div>
        <h2>
          <ClipboardCheck size={18} aria-hidden /> {title} <span className="count">{list.length}</span>
        </h2>
        <ul>
          {(all ? list : list.slice(0, SHOWN)).map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => open(p)}>
                <span>
                  <b>{p.name || (p.kind === 'month' ? monthLabel(p.month) : 'Sesión')}</b>
                  <small>
                    {[p.category, members.find((m) => m.uid === p.createdBy)?.name || p.coach, `desde el ${dShort(p.updatedAt)}`].filter(Boolean).join(' · ')}
                  </small>
                </span>
                <StatusBadge status={p.status} />
                <ChevronRight size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {!all && list.length > SHOWN && (
          <button type="button" className="link" onClick={() => setAll(true)}>
            Ver las {list.length}
          </button>
        )}
      </div>
    );
  return (
    <section className="pend" aria-label="Pendientes">
      {block('Te pidieron cambios', fix)}
      {block('Por revisar', check)}
    </section>
  );
}
