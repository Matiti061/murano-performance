import { useEffect, useState } from 'react';
import { Modal } from '../components/Modal';
import { Button } from '../components/ui';
import { useTeam } from '../data/store';
import { DAYS7 } from '../data/club';

/** "Mis datos": nombre del entrenador y días habituales de entrenamiento. */
export function MyDataDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, setMe } = useTeam();
  const [name, setName] = useState(me.name);
  const [days, setDays] = useState<number[]>(me.days ?? [0, 1, 2, 3, 4]);
  const [all, setAll] = useState(me.days === null);

  useEffect(() => {
    if (!open) return;
    setName(me.name);
    setDays(me.days ?? [0, 1, 2, 3, 4]);
    setAll(me.days === null);
  }, [open, me]);

  const save = () => {
    setMe({ name: name.trim(), days: all || !days.length ? null : [...days].sort() });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mis datos"
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="accent" onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <p className="hint">
        Tu nombre se completa solo como «Entrenador» en cada planificación nueva. Los días de entrenamiento son los que se muestran por defecto en la
        semanal; los demás se pueden ver con un botón.
      </p>
      <label className="fld" style={{ marginTop: 12 }}>
        Tu nombre
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Ej. Yeraldin Güenchur" />
      </label>
      <p style={{ margin: '14px 0 4px' }}>
        <b>Días de entrenamiento</b>
      </p>
      <div className="ckgrid">
        {DAYS7.map((d, i) => (
          <label key={d}>
            <input
              type="checkbox"
              checked={days.includes(i)}
              disabled={all}
              onChange={(e) => setDays((l) => (e.target.checked ? [...l, i] : l.filter((x) => x !== i)))}
            />
            {d}
          </label>
        ))}
      </div>
      <label className="ckone">
        <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Mostrar siempre los 7 días
      </label>
    </Modal>
  );
}
