import { useState } from 'react';
import { SearchX } from 'lucide-react';
import { useApp, useTeam } from '../../data/store';
import type { Exercise } from '../../data/types';
import { Button, EmptyState } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { plural, uid } from '../../lib/util';
import { FROM_U12 } from '../../data/club';
import { HomeFrame } from '../HomeFrame';
import { blankExercise, emptyFilter, ExerciseDialog, ExerciseView, ExList, filterLib, LibBar, useLibrary } from './parts';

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

  const drop = async (x: Exercise) => {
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
  };
  const filtered = Boolean(f.q.trim() || f.fund || f.cat || f.lvl || f.mine);

  return (
    <HomeFrame
      section="biblioteca"
      title="Biblioteca"
      actions={
        <Button variant="accent" onClick={() => setEdit({ ...blankExercise(me.name || account?.email || ''), updatedAt: 0 })}>
          + Nuevo ejercicio
        </Button>
      }
    >
      <LibBar f={f} set={setF} />
      <p className="hint libn" aria-live="polite">
        {plural(list.length, 'ejercicio', 'ejercicios')}
        {filtered && list.length > 0 && (
          <button type="button" className="link" onClick={() => setF(emptyFilter())}>
            Quitar filtros
          </button>
        )}
      </p>
      {!list.length ? (
        <EmptyState
          icon={SearchX}
          title="No encontramos ejercicios"
          text="Prueba con otra palabra o quita los filtros."
          action={<Button onClick={() => setF(emptyFilter())}>Quitar filtros</Button>}
        />
      ) : (
        <ExList key={JSON.stringify(f)} list={list} onOpen={setView} />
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
            {view && canEdit(view) && (
              <>
                <Button
                  variant="danger"
                  onClick={() => {
                    const x = view;
                    setView(null);
                    void drop(x);
                  }}
                >
                  Eliminar
                </Button>
                <Button
                  variant="accent"
                  onClick={() => {
                    setEdit(view);
                    setView(null);
                  }}
                >
                  Editar
                </Button>
              </>
            )}
          </>
        }
      />
      <ExerciseDialog draft={edit} onClose={() => setEdit(null)} />
    </HomeFrame>
  );
}
