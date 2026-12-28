import { useState } from 'react';
import { Button } from '../../components/ui';
import { useApp, useTeam } from '../../data/store';
import { hasContent, STATUS_LABEL } from '../../data/club';
import { trainSteps } from '../../data/steps';
import type { PlanComment, PlanDoc, PlanStatus } from '../../data/types';
import { uid } from '../../lib/util';
import { StatusBadge } from '../Home';

function revText(s: PlanStatus, reviewer: boolean, author: boolean) {
  if (!reviewer && !author) return '';
  if (reviewer) {
    if (s === 'borrador') return 'Borrador del entrenador. Aún no la envía a revisión.';
    if (s === 'enviada') return 'Enviada. Espera tu revisión.';
    if (s === 'en_revision') return 'En revisión.';
    if (s === 'requiere_modificaciones') return 'Se pidieron modificaciones. Espera la corrección del entrenador.';
    if (s === 'aprobada') return 'Aprobada.';
    return 'Ejecutada.';
  }
  if (s === 'borrador') return 'Cuando esté lista, envíala al supervisor para su revisión.';
  if (s === 'enviada') return 'Enviada al supervisor. Mientras espera revisión no se puede editar. Si necesitas cambiarla, vuelve a borrador.';
  if (s === 'en_revision') return 'El supervisor la está revisando. No se puede editar durante la revisión.';
  if (s === 'requiere_modificaciones') return 'El supervisor pidió cambios. Lee las observaciones, corrige y vuelve a enviarla.';
  if (s === 'aprobada') return 'Aprobada. Después de entrenar, márcala como ejecutada. Para modificarla, vuelve a borrador.';
  return 'Ejecutada: queda como registro.';
}

/** Barra de estado y observaciones (revisión del supervisor). */
export function ReviewBar({ doc, onChange }: { doc: PlanDoc; onChange: (fn: (d: PlanDoc) => PlanDoc) => void }) {
  const { account } = useApp();
  const { supervisor: reviewer, canEdit, me } = useTeam();
  const author = canEdit(doc);
  const s = doc.status;
  const comments = doc.comments ?? [];
  const [open, setOpen] = useState(s === 'requiere_modificaciones');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const by = me.name || account?.name || account?.email || 'Entrenador';

  const push = (c: Omit<PlanComment, 'id' | 'at' | 'by'>, status?: PlanStatus) =>
    onChange((d) => ({
      ...d,
      status: status ?? d.status,
      comments: [...(d.comments ?? []), { id: uid(), at: Date.now(), by: `${by}${reviewer ? ' · Supervisor' : ''}`, ...c }].slice(-80),
    }));

  const setStatus = (next: PlanStatus) => {
    setErr('');
    if (next === 'requiere_modificaciones' && !text.trim()) {
      setOpen(true);
      setErr('Escribe en Observaciones qué hay que modificar.');
      return;
    }
    if (next === 'enviada' && !(doc.kind === 'session' ? trainSteps(doc).length : hasContent(doc))) {
      setErr(doc.kind === 'session' ? 'Todavía no tiene ejercicios. Agrega al menos uno antes de enviarla.' : 'Todavía está vacía. Escribe algo antes de enviarla.');
      return;
    }
    push({ text: text.trim(), status: next }, next);
    setText('');
  };

  const btns: [PlanStatus, string, boolean][] = [];
  if (author) {
    if (s === 'borrador' || s === 'requiere_modificaciones') btns.push(['enviada', 'Enviar a revisión', true]);
    if (s === 'enviada' || s === 'aprobada' || s === 'requiere_modificaciones') btns.push(['borrador', s === 'requiere_modificaciones' ? 'Seguir como borrador' : 'Volver a borrador', false]);
    if (s === 'aprobada') btns.push(['ejecutada', 'Marcar como ejecutada', true]);
  }
  if (reviewer) {
    if (s === 'enviada') btns.push(['en_revision', 'Tomar en revisión', false]);
    if (s === 'enviada' || s === 'en_revision' || s === 'aprobada') btns.push(['requiere_modificaciones', 'Solicitar modificaciones', false]);
    if (s === 'enviada' || s === 'en_revision') btns.push(['aprobada', 'Aprobar', true]);
  }
  const notes = comments.filter((c) => c.text);

  return (
    <div className={`rev rv-${s} no-print`}>
      <div className="rv-top">
        <span className="rv-lab">Estado</span>
        <StatusBadge status={s} />
        <span className="rv-txt">{revText(s, reviewer, author)}</span>
        <span className="rv-btns">
          {btns.map(([st, label, main]) => (
            <Button key={st} size="sm" variant={main ? 'accent' : 'secondary'} onClick={() => setStatus(st)}>
              {label}
            </Button>
          ))}
          <Button size="sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            Observaciones ({notes.length})
          </Button>
        </span>
      </div>
      {err && (
        <p className="form-error" role="alert" style={{ marginTop: 8 }}>
          {err}
        </p>
      )}
      {open && (
        <div className="rv-panel">
          {comments.length ? (
            <ul className="cms">
              {comments.map((c) => (
                <li key={c.id} className="cm">
                  <div>
                    {c.by} <small>· {new Date(c.at).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
                  </div>
                  <p>
                    {c.status && <em>Cambió el estado a «{STATUS_LABEL[c.status]}». </em>}
                    {c.text}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">Todavía no hay observaciones.</p>
          )}
          {(reviewer || author) && (
            <>
              <label className="fld">
                {reviewer ? 'Observación o motivo' : 'Responder al supervisor'}
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={text}
                  placeholder={reviewer ? 'Escribe una observación. Para pedir modificaciones es obligatoria.' : 'Escribe tu respuesta…'}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <Button
                  size="sm"
                  disabled={!text.trim()}
                  onClick={() => {
                    push({ text: text.trim() });
                    setText('');
                  }}
                >
                  {reviewer ? 'Comentar' : 'Responder'}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
