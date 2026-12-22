import { useState } from 'react';
import { useApp, useTeam } from '../../data/store';
import type { Exercise } from '../../data/types';
import { Button } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { uid } from '../../lib/util';
import { FROM_U12 } from '../../data/club';
import { HomeFrame } from '../HomeFrame';
import { blankExercise, emptyFilter, ExCard, ExerciseDialog, ExerciseView, filterLib, LibBar, useLibrary } from './parts';

/** Biblioteca de ejercicios del club. */
export function LibraryScreen() {
  const { account } = useApp();
  const { me, remove, role } = useTeam();
  const { confirm, toast } = useFeedback();
  const all = useLibrary();
  const [f, setF] = useState(emptyFilter);
  const [view, setView] = useState<Exercise | null>(null);
  const [edit, setEdit] = useState<Exercise | null>(null);
  const list = filterLib(all, f, account?.uid);
  const canEdit = (x: Exercise) => !x.base && (!x.ownerUid || x.ownerUid === account?.uid || role === 'owner' || role === 'admin');

  const dup = (x: Exercise) =>
    setEdit({ ...structuredClone(x), id: uid(), base: undefined, updatedAt: 0, ownerUid: account?.uid, name: `${x.name} (copia)`, cats: x.cats === FROM_U12 ? '' : x.cats, author: me.name || account?.email || '' });

  return (
    <HomeFrame section="biblioteca">
      <LibBar
        f={f}
        set={setF}
        extra={
          <Button variant="accent" onClick={() => setEdit({ ...blankExercise(me.name || account?.email || ''), updatedAt: 0 })}>
            + Nuevo ejercicio
          </Button>
        }
      />
      {!list.length ? (
        <p className="hint">No hay ejercicios con esos filtros.</p>
      ) : (
        <div className="exg">
          {list.map((x) => (
            <ExCard
              key={x.id}
              x={x}
              actions={
                <>
                  <Button size="sm" onClick={() => setView(x)}>
                    Ver
                  </Button>
                  <Button size="sm" onClick={() => dup(x)}>
                    Duplicar
                  </Button>
                  {canEdit(x) && (
                    <>
                      <Button size="sm" onClick={() => setEdit(x)}>
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          if (
                            await confirm({
                              title: 'Eliminar ejercicio',
                              text: `«${x.name}» se elimina de la biblioteca para todos los entrenadores. Las sesiones donde ya lo usaste no cambian.`,
                              confirmLabel: 'Eliminar',
                              danger: true,
                            })
                          ) {
                            remove('exercises', x.id);
                            toast('Ejercicio eliminado', 'success');
                          }
                        }}
                      >
                        Eliminar
                      </Button>
                    </>
                  )}
                </>
              }
            />
          ))}
        </div>
      )}
      <ExerciseView
        x={view}
        onClose={() => setView(null)}
        footer={
          <>
            <Button onClick={() => setView(null)}>Cerrar</Button>
            <Button
              onClick={() => {
                const x = view;
                setView(null);
                if (x) dup(x);
              }}
            >
              Duplicar
            </Button>
          </>
        }
      />
      <ExerciseDialog draft={edit} onClose={() => setEdit(null)} />
    </HomeFrame>
  );
}
