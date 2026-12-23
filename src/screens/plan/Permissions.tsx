import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { useApp, useTeam } from '../../data/store';
import { LOCKED } from '../../data/club';
import type { PlanDoc } from '../../data/types';

/** Aviso de quién es la planificación y si puedo editarla. */
export function AuthorNote({ doc, onAssign }: { doc: PlanDoc; onAssign: (uid: string) => void }) {
  const { account } = useApp();
  const { members, supervisor, canEdit, isMine, isOrphan } = useTeam();
  if (isMine(doc)) return null;
  if (isOrphan(doc))
    return (
      <div className="notice pnote no-print">
        {supervisor ? (
          <label>
            Esta planificación no tiene un entrenador a cargo. Elige quién se hace cargo:{' '}
            <select value="" onChange={(e) => e.target.value && onAssign(e.target.value)}>
              <option value="">Elegir…</option>
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.name}
                  {m.uid === account?.uid ? ' (yo)' : ''}
                </option>
              ))}
            </select>
          </label>
        ) : (
          'Solo lectura: esta planificación no tiene un entrenador a cargo. Pídele al supervisor que la asigne.'
        )}
      </div>
    );
  const name = members.find((m) => m.uid === doc.createdBy)?.name || 'otro entrenador';
  return (
    <div className="notice pnote no-print">
      Planificación de <b>{name}</b>.{' '}
      {canEdit(doc)
        ? LOCKED.includes(doc.status)
          ? 'Tienes su autorización para editarla cuando vuelva a borrador.'
          : 'Tienes su autorización para editarla.'
        : 'Solo lectura: para editarla, pídele que te autorice. También puedes duplicarla y trabajar en tu copia.'}
    </div>
  );
}

/** El entrenador elige quién más puede editar sus planificaciones. */
export function EditorsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { backend, account } = useApp();
  const { team, members } = useTeam();
  const { toast } = useFeedback();
  const mine = members.find((m) => m.uid === account?.uid);
  const others = members.filter((m) => m.uid !== account?.uid).sort((a, b) => a.name.localeCompare(b.name));
  // Los que ya no están en el club se quitan de la lista al guardar
  const editors = (mine?.editors ?? []).filter((u) => others.some((m) => m.uid === u));
  const set = (list: string[]) => {
    if (account) backend?.updateMember?.(team.id, account.uid, { editors: list }).catch(() => toast('No se pudo guardar. Revisa tu conexión.', 'error'));
  };
  return (
    <Modal open={open} onClose={onClose} title="Quién puede editar mis planificaciones" size="sm" footer={<Button onClick={onClose}>Listo</Button>}>
      <p className="hint">
        Todos los entrenadores de la categoría pueden ver tus planificaciones, pero solo tú las editas. Marca a quien quieras autorizar: podrá editar todas las tuyas
        hasta que lo desmarques. No puede eliminarlas.
      </p>
      {others.length ? (
        <div className="ckgrid one" style={{ marginTop: 10 }}>
          {others.map((m) => (
            <label key={m.uid}>
              <input
                type="checkbox"
                checked={editors.includes(m.uid)}
                onChange={(e) => set(e.target.checked ? [...editors, m.uid] : editors.filter((u) => u !== m.uid))}
              />
              {m.name}
            </label>
          ))}
        </div>
      ) : (
        <p style={{ marginTop: 10 }}>Todavía no hay otros entrenadores en el club.</p>
      )}
    </Modal>
  );
}
