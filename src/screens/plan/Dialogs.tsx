import { useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { useApp, useTeam } from '../../data/store';
import { DAYS7, findSlot, KX, monthLabel, newDoc, objectivesFor, ymAdd, ymNow, monthWeeks, weekRange, cap, MESES, monthNum } from '../../data/club';
import type { PlanDoc } from '../../data/types';
import { navigate } from '../../lib/router';
import { copyContent } from './actions';
import { uid } from '../../lib/util';

/** Elegir objetivos técnicos o tácticos. */
export function ObjDialog({
  open,
  title,
  group,
  category,
  selected,
  onSave,
  onClose,
}: {
  open: boolean;
  title: string;
  group: 'tec' | 'tac';
  category: string;
  selected: string[];
  onSave: (list: string[]) => void;
  onClose: () => void;
}) {
  const base = objectivesFor(category, group);
  const [sel, setSel] = useState<string[]>(selected);
  const [other, setOther] = useState('');
  useEffect(() => {
    if (open) {
      setSel(selected);
      setOther('');
    }
  }, [open, selected]);
  // Lo elegido antes que no está en la lista (objetivos propios o de otra categoría) se conserva
  const known = base.flatMap((g) => g[1]);
  const kept = [...new Set([...selected, ...sel])].filter((x) => !known.includes(x));
  const groups: [string, string[]][] = kept.length ? [...base, ['Otros ya elegidos', kept]] : base;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      guard="auto"
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="accent"
            onClick={() => {
              const x = other.trim();
              onSave(x && !sel.includes(x) ? [...sel, x].slice(0, 30) : sel);
              onClose();
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <p className="hint">Elige pocos: los más importantes. Después puedes seguir editando en cada nivel.</p>
      {groups.map(([t, items]) => (
        <div key={t} className="ckgrid one" role="group" aria-label={t || undefined}>
          {t && <b className="ckh">{t}</b>}
          {items.map((x) => (
            <label key={x}>
              <input type="checkbox" checked={sel.includes(x)} onChange={(e) => setSel((l) => (e.target.checked ? [...l, x] : l.filter((y) => y !== x)))} />
              {t && x.startsWith(`${t}: `) ? cap(x.slice(t.length + 2)) : x}
            </label>
          ))}
        </div>
      ))}
      <label className="fld" style={{ marginTop: 10 }}>
        Otro objetivo
        <input value={other} maxLength={70} placeholder="Escribe uno propio" onChange={(e) => setOther(e.target.value)} />
      </label>
    </Modal>
  );
}

/** Marcar los ejercicios de kinesiología del día. */
export function KinePickDialog({ row, text, onSave, onClose }: { row: string | null; text: string; onSave: (text: string) => void; onClose: () => void }) {
  const x = row ? KX[row] : null;
  const current = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const [sel, setSel] = useState<string[]>([]);
  useEffect(() => {
    if (row) setSel(current.filter((l) => KX[row]?.ex.includes(l)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row]);
  if (!x || !row) return null;
  const extra = current.filter((l) => !x.ex.includes(l));
  return (
    <Modal
      open={Boolean(row)}
      onClose={onClose}
      title={x.t}
      guard="auto"
      size="sm"
      footer={
        <>
          <Button onClick={() => setSel(x.ex)}>Marcar todos</Button>
          <Button onClick={() => setSel([])}>Quitar todos</Button>
          <Button
            variant="accent"
            onClick={() => {
              onSave([...x.ex.filter((e) => sel.includes(e)), ...extra].join('\n'));
              onClose();
            }}
          >
            Listo
          </Button>
        </>
      }
    >
      <p className="hint">{x.hint} Marca los ejercicios de hoy.</p>
      <div className="ckgrid one">
        {x.ex.map((e) => (
          <label key={e}>
            <input type="checkbox" checked={sel.includes(e)} onChange={(ev) => setSel((l) => (ev.target.checked ? [...l, e] : l.filter((y) => y !== e)))} />
            {e}
          </label>
        ))}
      </div>
    </Modal>
  );
}

/** Protocolo preventivo de kinesiología (20 minutos). */
export function KineGuideDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Sesión preventiva de kinesiología"
      size="lg"
      footer={
        <Button variant="accent" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      <p>
        <b>20 minutos al finalizar el entrenamiento.</b> Sin materiales: todo con el peso del cuerpo. Objetivo: disminuir factores de riesgo de lesión con
        movilidad, fortalecimiento, estabilidad y flexibilidad, con énfasis en tobillos, rodillas, caderas, zona lumbar y hombros.
      </p>
      <h3 className="tm">Fase 1 · Movilidad (5 min)</h3>
      <p className="hint">45 s de ejecución y 15 s de transición por ejercicio.</p>
      <ol className="kl">
        <li>
          <b>Movilidad de tobillo.</b> Llevar la rodilla sobre la punta del pie sin levantar el talón; alternar piernas.
        </li>
        <li>
          <b>Rotaciones de cadera 90/90.</b> Sentados, rodillas flexionadas, rotar ambas piernas de un lado a otro.
        </li>
        <li>
          <b>Gato-camello.</b> En cuadrupedia, flexión y extensión controlada de la columna.
        </li>
        <li>
          <b>Rotación torácica.</b> En cuadrupedia, una mano tras la cabeza y rotar el tronco.
        </li>
        <li>
          <b>Circunducción de hombros.</b> Círculos amplios y controlados hacia adelante y atrás.
        </li>
      </ol>
      <h3 className="tm">Fase 2 · Fortalecimiento y estabilidad (10 min)</h3>
      <p className="hint">Circuito de 10 ejercicios, 40 s de trabajo y 20 s de pausa. Una vuelta; primero la calidad técnica.</p>
      <ol className="kl">
        <li>
          <b>Equilibrio unipodal multidireccional.</b> Sobre una pierna, tocar con la otra hacia adelante, al lado y atrás.
        </li>
        <li>
          <b>Elevación de talones.</b> Subir ambos talones y bajar en 3 s.
        </li>
        <li>
          <b>Sentadilla excéntrica.</b> Bajar en 3 s y subir controlado, rodillas alineadas con los pies.
        </li>
        <li>
          <b>Peso muerto unipodal sin carga.</b> Inclinar el tronco y extender la pierna contraria atrás.
        </li>
        <li>
          <b>Puente de glúteos.</b> Elevar la pelvis y sostener 2 s.
        </li>
        <li>
          <b>Abducción lateral de cadera.</b> De lado, subir la pierna superior sin rotar la pelvis.
        </li>
        <li>
          <b>Dead bug.</b> Boca arriba, extender brazo y pierna contraria sin despegar la zona lumbar.
        </li>
        <li>
          <b>Plancha lateral.</b> 20 s por lado, cuerpo alineado.
        </li>
        <li>
          <b>Flexiones escapulares.</b> En plancha o cuadrupedia, juntar y separar escápulas sin flexionar codos.
        </li>
        <li>
          <b>Elevaciones Y-T-W.</b> Boca abajo, brazos formando Y, T y W sin arquear la espalda.
        </li>
      </ol>
      <h3 className="tm">Fase 3 · Estiramiento (5 min)</h3>
      <p className="hint">30 s por lado, sin rebotes ni dolor.</p>
      <ol className="kl">
        <li>
          <b>Gemelos.</b> Pierna posterior extendida, talón apoyado, peso hacia adelante.
        </li>
        <li>
          <b>Cuádriceps.</b> Talón al glúteo, rodillas juntas, pelvis neutra.
        </li>
        <li>
          <b>Isquiotibiales.</b> Sentados, pierna extendida, inclinar el tronco desde la cadera.
        </li>
        <li>
          <b>Flexores de cadera.</b> Media rodilla, pelvis hacia adelante sin arquear la espalda.
        </li>
        <li>
          <b>Hombro posterior.</b> Brazo por delante del pecho, acercarlo con el otro brazo.
        </li>
      </ol>
      <h3 className="tm">Indicaciones para entrenadores</h3>
      <table className="ktab">
        <tbody>
          {[
            ['Frecuencia', '2 a 3 veces por semana'],
            ['Intensidad', 'Baja a moderada (esfuerzo 3 a 5 de 10)'],
            ['Organización', 'Todo el equipo a la vez, con corrección postural permanente'],
            ['Progresión', 'Control, estabilidad y dificultad técnica'],
            ['Minivóley', 'Como juego y sin cargas: equilibrio, saltar y caer suave, gatear. Pocos minutos'],
            ['U12', 'Ejercicios simples, énfasis en coordinación y equilibrio'],
            ['U14', 'Introducción al control excéntrico y trabajo unipodal'],
            ['U16', 'Mayor exigencia de estabilidad y control corporal'],
            ['U18', 'Mayor complejidad y control neuromuscular'],
            ['Todo Competidor', 'Progresión individual según carga y antecedentes de lesiones'],
          ].map(([a, b]) => (
            <tr key={a}>
              <th>{a}</th>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint" style={{ marginTop: 12 }}>
        Propuesta preventiva y general. El estiramiento por sí solo no previene lesiones: importan la continuidad del fortalecimiento, el control
        neuromuscular y la gestión de cargas. Conviene que el kinesiólogo del club la valide y la adapte a los antecedentes de cada deportista.
      </p>
    </Modal>
  );
}

/** Duplicar a otro mes / semana / día (o año). */
export function DuplicateDialog({ doc, onClose }: { doc: PlanDoc | null; onClose: () => void }) {
  const { docs, save, myCats, me, isMine } = useTeam();
  const { account } = useApp();
  const { toast } = useFeedback();
  const [ym, setYm] = useState(ymNow());
  const [w, setW] = useState(1);
  const [d, setD] = useState(0);
  const [cat, setCat] = useState('');
  const [year, setYear] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!doc) return;
    setYm(doc.kind === 'month' ? ymAdd(doc.month || ymNow(), 1) : doc.month || ymNow());
    setW(doc.week || 1);
    setD(doc.day >= 0 ? doc.day : 0);
    setCat(doc.category);
    setYear(String(Number(doc.year || new Date().getFullYear()) + 1));
    setErr('');
  }, [doc]);
  if (!doc) return null;
  const weeks = monthWeeks(ym);
  const ok = () => {
    if (doc.kind === 'year') {
      if (!/^\d{4}$/.test(year)) return setErr('Escribe un año válido.');
      if (docs.some((p) => !p.trash && !p.tpl && p.kind === 'year' && p.category === cat && p.year === year))
        return setErr(`Ya existe un plan anual ${year} en esta categoría.`);
      const n: PlanDoc = { ...copyContent(doc, { ...doc }), id: uid(), year, season: year, name: `Plan anual ${year} · ${cat}`, category: cat, status: 'borrador', comments: [], trash: 0, tpl: false, createdBy: account?.uid };
      save('docs', n);
      toast('Plan anual duplicado', 'success');
      onClose();
      navigate(`p/${n.id}`);
      return;
    }
    const wk = doc.kind === 'month' ? 0 : w;
    const dd = doc.kind === 'session' ? d : -1;
    if (cat === doc.category && findSlot(docs, doc.kind, cat, ym, wk, dd)) return setErr('Ese destino ya tiene una planificación. Elige otro o ábrela desde la galería.');
    const fresh = newDoc(cat === doc.category ? docs : [], doc.kind, cat, ym, wk, dd, doc.coach);
    const n: PlanDoc = {
      ...copyContent(doc, fresh),
      name: fresh.name,
      date: fresh.date,
      createdBy: account?.uid,
      ...(isMine(doc) ? {} : { coach: me.name || account?.name || '' }),
    };
    save('docs', n);
    toast(cat === doc.category ? 'Planificación duplicada' : `Duplicada en ${cat}`, 'success');
    onClose();
    navigate(`p/${n.id}`);
  };
  return (
    <Modal
      open={Boolean(doc)}
      onClose={onClose}
      title={`Duplicar ${doc.kind === 'year' ? 'plan anual' : doc.kind === 'month' ? 'mensual' : doc.kind === 'week' ? 'semanal' : 'sesión'}`}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="accent" onClick={ok}>
            Duplicar
          </Button>
        </>
      }
    >
      <p className="hint">Se crea una copia nueva como borrador, con las fechas del destino. La original no cambia.</p>
      <div className="stack" style={{ marginTop: 10 }}>
        <label className="fld">
          Categoría de destino
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            {myCats.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {doc.kind === 'year' ? (
          <label className="fld">
            Año de destino
            <input type="number" value={year} min={2000} max={2100} onChange={(e) => setYear(e.target.value)} />
          </label>
        ) : (
          <label className="fld">
            Mes de destino
            <select value={ym} onChange={(e) => setYm(e.target.value)}>
              {Array.from({ length: 16 }, (_, i) => ymAdd(`${new Date().getFullYear()}-01`, i - 1)).map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
          </label>
        )}
        {(doc.kind === 'week' || doc.kind === 'session') && (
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
        {doc.kind === 'session' && (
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
  );
}

/** Exportar como texto (para pasarla a un colega). */
export function ExportDialog({ doc, onClose }: { doc: PlanDoc | null; onClose: () => void }) {
  const { toast } = useFeedback();
  if (!doc) return null;
  const json = JSON.stringify({ app: 'murano-plan', version: 1, doc });
  return (
    <Modal
      open={Boolean(doc)}
      onClose={onClose}
      title="Exportar"
      footer={
        <>
          <Button onClick={onClose}>Cerrar</Button>
          <Button
            variant="accent"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(json);
                toast('Copiado', 'success');
              } catch {
                toast('No se pudo copiar: selecciona el texto y cópialo a mano.', 'error');
              }
            }}
          >
            Copiar
          </Button>
        </>
      }
    >
      <p className="hint">Copia este texto y guárdalo en un mensaje o nota. Un colega lo pega en Importar y recibe su propia copia.</p>
      <textarea
        className="textarea"
        readOnly
        value={json}
        onFocus={(e) => e.target.select()}
        style={{ marginTop: 10, minHeight: 170, fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 12 }}
        aria-label="Texto para exportar"
      />
    </Modal>
  );
}

export const monthNameOf = (ym: string) => cap(MESES[monthNum(ym)] ?? '');
