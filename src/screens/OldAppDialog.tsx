import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../components/Modal';
import { Button } from '../components/ui';
import { useApp, useTeam } from '../data/store';
import { chunk } from '../data/backup';
import { emptyRows, planOldImport, readOldFile, sameCategory, scanOld, tableLabel, type OldFile, type OldRows } from '../data/oldApp';
import { readAll } from '../data/readAll';
import type { CollectionMap, ID } from '../data/types';
import { useI18n } from '../lib/i18n';
import { errorKey } from '../lib/errors';
import { navigate } from '../lib/router';

type Coll = 'docs' | 'exercises' | 'events';
type Ids = Record<Coll, Set<ID>>;
const COLLS: Coll[] = ['docs', 'exercises', 'events'];

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Carga los datos de la app anterior (Supabase) en este club, a partir de los
 * archivos que se exportan de allá. Muestra qué trae antes de guardar y no pisa
 * lo que ya está cargado, así que se puede repetir sin duplicar.
 */
export function OldAppDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { team, members, setCategory } = useTeam();
  const backend = useApp().backend!;
  const cloud = backend.kind === 'cloud';

  const [rows, setRows] = useState<OldRows>(emptyRows);
  const [files, setFiles] = useState<OldFile[]>([]);
  const [existing, setExisting] = useState<Ids | null>(null);
  const [cats, setCats] = useState<Record<string, string>>({});
  const [owners, setOwners] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState<{ text: string; first?: { id: ID; category: string } } | null>(null);

  useEffect(() => {
    if (open) return;
    setRows(emptyRows());
    setFiles([]);
    setExisting(null);
    setCats({});
    setOwners({});
    setErr('');
    setDone(null);
  }, [open]);

  // El resultado queda al final de la ventana: se lleva a la vista
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (busy || done || err) endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [busy, done, err]);

  const found = useMemo(() => scanOld(rows), [rows]);
  const catOf = (old: string) => cats[old] ?? sameCategory(old, team.categories);
  const ownerOf = (mail: string) => owners[mail] ?? (mail && members.find((m) => m.email?.toLowerCase() === mail)?.uid) ?? '';
  const plan = useMemo(
    () => (existing ? planOldImport(rows, catOf, ownerOf, existing) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, existing, cats, owners, team.categories, members],
  );

  const total = plan ? plan.docs.length + plan.exercises.length + plan.events.length : 0;
  // Solo se pregunta por lo que no se reconoce solo
  const askCats = found.categories.filter(([c]) => !sameCategory(c, team.categories));
  const askOwners = cloud ? found.owners : [];

  const addFiles = async (list: FileList) => {
    setErr('');
    setDone(null);
    setBusy('Leyendo los archivos…');
    try {
      const next: OldRows = { plans: new Map(rows.plans), exercises: new Map(rows.exercises), events: new Map(rows.events), status: new Map(rows.status), comments: new Map(rows.comments) };
      const read: OldFile[] = [];
      for (const f of Array.from(list)) read.push(readOldFile(f.name, await f.text(), next));
      if (!existing) setExisting(await currentIds());
      setRows(next);
      setFiles((old) => [...old.filter((o) => !read.some((r) => r.name === o.name)), ...read]);
    } catch (e) {
      setErr(t(errorKey(e)));
    } finally {
      setBusy('');
    }
  };

  /** Lo que ya hay en el club, leído del servidor: la copia del dispositivo puede estar incompleta. */
  const currentIds = async (): Promise<Ids> => {
    const ids = (l: { id: ID }[]) => new Set(l.map((d) => d.id));
    if (backend.list) {
      const [docs, exercises, events] = await Promise.all(COLLS.map((c) => backend.list!(team.id, c)));
      return { docs: ids(docs), exercises: ids(exercises), events: ids(events) };
    }
    const all = await readAll(backend, team.id);
    return { docs: ids(all.docs), exercises: ids(all.exercises), events: ids(all.events) };
  };

  const load = async (only?: ID) => {
    if (!plan || !existing) return;
    if (cloud && !navigator.onLine) return setErr(t('error.offline'));
    setErr('');
    setDone(null);
    const todo = { docs: only ? plan.docs.filter((d) => d.id === only) : plan.docs, exercises: only ? [] : plan.exercises, events: only ? [] : plan.events };
    const all = todo.docs.length + todo.exercises.length + todo.events.length;
    const ids: Ids = { docs: new Set(existing.docs), exercises: new Set(existing.exercises), events: new Set(existing.events) };
    const first = todo.docs[0];
    let n = 0;
    try {
      for (const coll of COLLS)
        for (const part of chunk(todo[coll] as CollectionMap[typeof coll][])) {
          setBusy(`Cargando ${n} de ${all}…`);
          await backend.putMany(team.id, coll, part);
          part.forEach((d) => ids[coll].add(d.id));
          n += part.length;
        }
      setDone({
        text: only
          ? `Se cargó «${first.name}» en ${first.category}. Ábrela y revisa que esté completa antes de cargar el resto.`
          : `Listo: se ${n === 1 ? 'cargó 1 elemento' : `cargaron ${n} elementos`} en el club.`,
        first: first && { id: first.id, category: first.category },
      });
    } catch (e) {
      setErr(`${t(errorKey(e))} Se alcanzaron a cargar ${n} de ${all}. Puedes intentarlo de nuevo: lo ya cargado no se repite.`);
    } finally {
      setExisting(ids);
      setBusy('');
    }
  };

  // Para la prueba: una sesión con dibujo si la hay; si no, cualquier sesión
  const sample = plan?.docs.find((d) => d.kind === 'session' && !d.tpl && Object.keys(d.draw).length) ?? plan?.docs.find((d) => d.kind === 'session' && !d.tpl) ?? plan?.docs[0];

  const sessions = plan?.docs.filter((d) => d.kind === 'session' && !d.tpl).length ?? 0;
  const months = plan?.docs.filter((d) => d.kind === 'month' && !d.tpl).length ?? 0;
  const tpls = plan?.docs.filter((d) => d.tpl).length ?? 0;
  const loadLines = plan
    ? [
        months && count(months, 'planificación mensual', 'planificaciones mensuales'),
        plan.weeks && `${count(plan.weeks, 'semanal', 'semanales')}, dentro de su mensual`,
        sessions && count(sessions, 'sesión', 'sesiones'),
        tpls && `${count(tpls, 'plantilla', 'plantillas')}${plan.undated ? ` (${plan.undated === tpls ? 'no tenían fecha' : `${plan.undated} porque no tenían fecha`})` : ''}`,
        plan.exercises.length && count(plan.exercises.length, 'ejercicio de la biblioteca', 'ejercicios de la biblioteca'),
        plan.events.length && count(plan.events.length, 'evento del calendario', 'eventos del calendario'),
      ].filter(Boolean)
    : [];

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title="Cargar datos de la app anterior"
      size="lg"
      footer={
        <>
          <Button onClick={onClose} disabled={Boolean(busy)}>
            {done ? 'Cerrar' : 'Cancelar'}
          </Button>
          {total > 1 && sample && (
            <Button onClick={() => load(sample.id)} disabled={Boolean(busy)}>
              Probar con una
            </Button>
          )}
          <Button variant="accent" onClick={() => load()} disabled={Boolean(busy) || !total}>
            {total ? `Cargar ${total}` : 'Cargar'}
          </Button>
        </>
      }
    >
      <div className="stack oldapp">
        <p className="hint">
          Elige los archivos exportados desde Supabase (CSV o JSON). Se cargan en <b>{team.name}</b> y no pisan lo que ya está: puedes repetir la carga sin duplicar.
        </p>
        <input
          type="file"
          multiple
          accept=".csv,.json,text/csv,application/json"
          aria-label="Archivos exportados desde Supabase"
          disabled={Boolean(busy)}
          onChange={(e) => {
            const list = e.target.files;
            if (list?.length) void addFiles(list).finally(() => (e.target.value = ''));
          }}
        />

        {files.length > 0 && (
          <ul className="oldapp-files">
            {files.map((f) => {
              const got = (Object.keys(f.found) as (keyof OldFile['found'])[]).filter((k) => f.found[k]).map((k) => tableLabel(k, f.found[k]));
              return (
                <li key={f.name}>
                  <b>{f.name}</b>
                  <span>{got.join(' · ') || 'No trae datos que la app pueda usar.'}</span>
                  {f.other > 0 && got.length > 0 && <span>{count(f.other, 'fila', 'filas')} de otras tablas, que no se usan.</span>}
                  {f.bad > 0 && (
                    <span className="form-error">
                      {count(f.bad, 'fila no se pudo leer', 'filas no se pudieron leer')}. Suele pasar si el archivo se abrió y guardó con Excel, que corta los textos largos: usa el original.
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {plan && askCats.length > 0 && (
          <fieldset className="oldapp-map">
            <legend>Categorías que no coinciden con las del club</legend>
            {askCats.map(([c, n]) => (
              <label key={c || '-'}>
                <span>
                  {c || 'Sin categoría'} <small>({n})</small>
                </span>
                <select className="input" value={catOf(c)} onChange={(e) => setCats((m) => ({ ...m, [c]: e.target.value }))}>
                  <option value="">No cargar</option>
                  {team.categories.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>
        )}

        {plan && askOwners.length > 0 && (
          <fieldset className="oldapp-map">
            <legend>¿Quién queda a cargo de sus planificaciones?</legend>
            {askOwners.map(([mail, n]) => (
              <label key={mail || '-'}>
                <span>
                  {mail || 'Sin correo'} <small>({n})</small>
                </span>
                <select className="input" value={ownerOf(mail)} onChange={(e) => setOwners((m) => ({ ...m, [mail]: e.target.value }))}>
                  <option value="">Sin asignar</option>
                  {members.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <p className="hint">Si un entrenador todavía no tiene cuenta en la app, conviene que la cree antes de cargar.</p>
          </fieldset>
        )}

        {plan && (
          <div className="oldapp-sum">
            <section>
              <h3>Se carga</h3>
              {loadLines.length ? (
                <ul>
                  {loadLines.map((l) => (
                    <li key={String(l)}>{l}</li>
                  ))}
                </ul>
              ) : (
                <p className="hint">Nada nuevo por cargar.</p>
              )}
            </section>
            {(plan.skipped.length > 0 || plan.photos > 0) && (
              <section>
                <h3>No se carga</h3>
                <ul>
                  {plan.skipped.map((x) => (
                    <li key={x.why}>
                      {x.why}: {x.n}
                    </li>
                  ))}
                  {plan.photos > 0 && <li>Las fotos de {count(plan.photos, 'planificación', 'planificaciones')}</li>}
                </ul>
              </section>
            )}
          </div>
        )}

        <div ref={endRef}>
          <div role="status" aria-live="polite">
            {busy && <p className="hint">{busy}</p>}
            {done && (
              <p className="notice">
                {done.text}{' '}
                {done.first && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      setCategory(done.first!.category);
                      onClose();
                      navigate(`p/${done.first!.id}`);
                    }}
                  >
                    Abrir
                  </button>
                )}
              </p>
            )}
          </div>
          {err && (
            <p className="form-error" role="alert">
              {err}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
