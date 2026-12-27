import { useState } from 'react';
import { Button } from '../../components/ui';
import { availMin, dayMins, emptyEval, EV_CUM, playerWords } from '../../data/club';
import { attendanceFacts } from '../../data/stats';
import { useMedia } from '../../lib/hooks';
import type { Attendance, PlanDoc, SessionEval } from '../../data/types';

const DETAILS = [
  ['pos', 'Aspectos positivos'],
  ['mej', 'Aspectos por mejorar'],
  ['ok', 'Ejercicios que funcionaron'],
  ['mod', 'Modificaciones realizadas'],
] as const;
const es = (n: number) => String(n).replace('.', ',');

/** Evaluación posterior a la sesión: lo que ya está en la asistencia no se vuelve a pedir. */
export function EvalBox({ doc, onChange, attendance, readOnly }: { doc: PlanDoc; readOnly?: boolean; onChange: (fn: (d: PlanDoc) => PlanDoc) => void; attendance?: Attendance }) {
  const e = doc.eval ?? emptyEval();
  const pw = playerWords(doc.category);
  const [msg, setMsg] = useState('');
  // En el celular parte plegada: se completa después de entrenar
  const phone = useMedia('(max-width: 760px)');
  const [open, setOpen] = useState(false);
  const folded = phone && !open;
  const written = DETAILS.filter(([k]) => e[k].trim()).length;
  const [more, setMore] = useState(written > 0);
  const pm = dayMins(doc.cells).total || availMin(doc);
  const obj = [...doc.obj.tec, ...doc.obj.tac].join(' · ') + (doc.obj.text ? `${doc.obj.tec.length + doc.obj.tac.length ? ' — ' : ''}${doc.obj.text}` : '');
  const set = (patch: Partial<SessionEval>) => onChange((d) => ({ ...d, eval: { ...(d.eval ?? emptyEval()), ...patch } }));
  const num = (v: string, max: number) => (v === '' ? undefined : Math.max(0, Math.min(max, Number(v))));

  const facts = attendanceFacts(attendance);
  // Un número escrito a mano manda sobre la asistencia, hasta que se elija usar la asistencia
  const [ownPresent, setOwnPresent] = useState(e.present !== undefined);
  const askPresent = ownPresent || facts.present === undefined;
  const askRpe = e.rpe !== undefined || facts.rpe === undefined;
  const rpe = e.rpe ?? facts.rpe;
  const load = e.real !== undefined && rpe !== undefined ? Math.round(e.real * rpe) : null;

  const finish = () => {
    if (e.cum === '') return setMsg('Marca cuánto se cumplió el objetivo.');
    if (rpe === undefined) return setMsg('Marca qué tan exigente fue la sesión.');
    if (e.real === undefined && !pm) return setMsg('Escribe cuántos minutos duró.');
    setMsg('');
    set({ done: true, at: Date.now(), real: e.real ?? pm });
  };

  return (
    <section className="evb" aria-labelledby="ev-h">
      <div className="evh">
        <h3 id="ev-h">Evaluación de la sesión</h3>
        <span className={`chip ${e.done ? 'ok' : 'warn'}`}>{e.done ? 'Evaluada' : 'Pendiente'}</span>
        {phone && (
          <Button className="no-print" aria-expanded={open} aria-controls="ev-body" onClick={() => setOpen((o) => !o)}>
            {open ? 'Ocultar' : e.done ? 'Ver' : 'Evaluar'}
          </Button>
        )}
      </div>
      <div id="ev-body" className={folded ? 'folded' : undefined}>
        <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          {obj && (
            <p className="evobj">
              <b>Objetivo planificado:</b> {obj}
            </p>
          )}
          <div className="evq">
            <div className="fld">
              ¿Se cumplió el objetivo?
              <div className="evcum" role="radiogroup" aria-label="Cumplimiento del objetivo">
                {EV_CUM.map(([v, label]) => (
                  <button key={v} type="button" role="radio" aria-checked={e.cum === v} className={`evc ${e.cum === v ? 'on' : ''}`} onClick={() => set({ cum: e.cum === v ? '' : v })}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="fld">
              ¿Qué tan exigente fue? (RPE)
              {askRpe ? (
                <>
                  <div className="evrpe" role="radiogroup" aria-label="RPE de la sesión, de 1 muy suave a 10 máximo">
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={e.rpe === n} className={`evc ${e.rpe === n ? 'on' : ''}`} onClick={() => set({ rpe: e.rpe === n ? undefined : n })}>
                        {n}
                      </button>
                    ))}
                  </div>
                  <small className="evends">
                    <span>1 · muy suave</span>
                    <span>10 · máximo</span>
                  </small>
                  {e.rpe !== undefined && (e.rpe < 1 || !Number.isInteger(e.rpe)) && <small>Guardado: {es(e.rpe)}</small>}
                  {e.rpe !== undefined && facts.rpe !== undefined && facts.rpe !== e.rpe && (
                    <button type="button" className="evlink" onClick={() => set({ rpe: undefined })}>
                      Usar el promedio de la asistencia: {es(facts.rpe)}
                    </button>
                  )}
                </>
              ) : (
                <p className="evauto">
                  <b>{es(facts.rpe!)}</b> {facts.rpeN === 1 ? `según ${pw.a} ${pw.one}` : `promedio de ${facts.rpeN} ${pw.many}`} en la asistencia
                </p>
              )}
            </div>
            <label className="fld">
              ¿Cuánto duró? (minutos)
              <input type="number" min={0} max={600} inputMode="numeric" value={e.real ?? ''} placeholder={pm ? String(pm) : ''} onChange={(ev) => set({ real: num(ev.target.value, 600) })} />
              {e.real === undefined && pm > 0 && <small>Si no escribes nada, se guardan los {pm} min planificados.</small>}
            </label>
            <div className="fld">
              {askPresent ? (
                <>
                  <label htmlFor="ev-pres">Presentes (opcional)</label>
                  <input id="ev-pres" type="number" min={0} max={100} inputMode="numeric" value={e.present ?? ''} onChange={(ev) => set({ present: num(ev.target.value, 100) })} />
                  {facts.present === undefined ? (
                    <small>Si pasas asistencia, se llena solo.</small>
                  ) : (
                    facts.present !== e.present && (
                      <button
                        type="button"
                        className="evlink"
                        onClick={() => {
                          setOwnPresent(false);
                          set({ present: undefined });
                        }}
                      >
                        Usar la asistencia: {facts.present}
                      </button>
                    )
                  )}
                </>
              ) : (
                <>
                  Presentes
                  <p className="evauto">
                    <b>{facts.present}</b> según la asistencia
                  </p>
                </>
              )}
            </div>
            <label className="fld evwide">
              ¿Qué recordar para la próxima? (opcional)
              <textarea rows={2} value={e.next} onChange={(ev) => set({ next: ev.target.value })} />
            </label>
          </div>
          <button type="button" className="evlink evmore" aria-expanded={more} aria-controls="ev-more" onClick={() => setMore((x) => !x)}>
            {more ? '– Ocultar detalles' : `+ Agregar detalles${written ? ` (${written})` : ''}`}
          </button>
          <div id="ev-more" className="evg2" hidden={!more}>
            {DETAILS.map(([k, label]) => (
              <label key={k} className="fld">
                {label}
                <textarea rows={2} value={e[k]} onChange={(ev) => set({ [k]: ev.target.value })} />
              </label>
            ))}
          </div>
          {load !== null && (
            <p className="evload" aria-live="polite">
              Carga de la sesión: <b>{load}</b> <span className="hint">(minutos × RPE: sirve para comparar con otras sesiones)</span>
            </p>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
            {e.done ? (
              <span className="hint">Los cambios se guardan solos.</span>
            ) : (
              <Button variant="accent" onClick={finish}>
                Marcar como evaluada
              </Button>
            )}
            {msg && (
              <span className="form-error" role="alert">
                {msg}
              </span>
            )}
          </div>
        </fieldset>
      </div>
    </section>
  );
}
