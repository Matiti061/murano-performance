import { useTeam } from '../data/store';
import { dShort, inUse, kindLabel, monthLabel } from '../data/club';
import { Button } from '../components/ui';
import { useFeedback } from '../components/feedback';
import { HomeFrame } from './HomeFrame';

/** Papelera: planificaciones eliminadas, para restaurar o borrar para siempre. */
export function TrashScreen() {
  const { docs, save, remove, attendance, canRemove } = useTeam();
  const { confirm, toast } = useFeedback();
  const list = docs.filter((p) => p.trash && !p.tpl && (inUse(p) || p.kind === 'match') && canRemove(p)).sort((a, b) => b.trash - a.trash);

  const purge = async (ids: string[]) => {
    if (
      !(await confirm({
        title: 'Eliminar definitivamente',
        text: `${ids.length === 1 ? 'Vas a borrar esta planificación' : `Vas a borrar ${ids.length} planificaciones`} para siempre, con su asistencia. Esto no se puede deshacer.`,
        confirmLabel: 'Eliminar para siempre',
        danger: true,
      }))
    )
      return;
    ids.forEach((id) => {
      remove('docs', id);
      if (attendance.some((a) => a.sessionId === id)) remove('attendance', id);
    });
    toast(ids.length === 1 ? 'Planificación eliminada' : `${ids.length} planificaciones eliminadas`, 'success');
  };

  return (
    <HomeFrame section="papelera">
      <h3 className="hsec">Papelera</h3>
      <div className="hfilter">
        <span className="hint">Lo que eliminas queda acá. Puedes restaurarlo o borrarlo para siempre.</span>
        {list.length > 0 && (
          <Button variant="danger" onClick={() => purge(list.map((p) => p.id))}>
            Vaciar papelera
          </Button>
        )}
      </div>
      {!list.length ? (
        <p className="hint hempty">La papelera está vacía.</p>
      ) : (
        <div className="hgrid">
          {list.map((p) => (
            <div key={p.id} className="hcard" style={{ cursor: 'default' }}>
              <span className="hc-cat">{kindLabel(p)}</span>
              <b className="hc-name">{p.name || 'Sin nombre'}</b>
              <span className="hc-meta">{[p.category, p.kind === 'match' ? p.date.split('-').reverse().join('-') : p.month ? monthLabel(p.month) : p.year, p.week ? `Semana ${p.week}` : ''].filter(Boolean).join(' › ')}</span>
              <span className="hc-foot">Eliminada {dShort(p.trash)}</span>
              <span style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <Button size="sm" onClick={() => save('docs', { ...p, trash: 0 })}>
                  Restaurar
                </Button>
                <Button size="sm" variant="danger" onClick={() => purge([p.id])}>
                  Borrar
                </Button>
              </span>
            </div>
          ))}
        </div>
      )}
    </HomeFrame>
  );
}
