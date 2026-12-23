import { useState } from 'react';
import { Button } from '../../components/ui';
import { dayMins, emptyEval, EV_CUM } from '../../data/club';
import { useMedia } from '../../lib/hooks';
import type { PlanDoc, SessionEval } from '../../data/types';

/** Evaluación posterior a la sesión. */
export function EvalBox({ doc, onChange, presentCount, readOnly }: { doc: PlanDoc; readOnly?: boolean; onChange: (fn: (d: PlanDoc) => PlanDoc) => void; presentCount?: number }) {
  const e = doc.eval ?? emptyEval();
  const [msg, setMsg] = useState('');
  // En el celular parte plegada: se completa después de entrenar
  const phone = useMedia('(max-width: 760px)');
  const [open, setOpen] = useState(false);
  const folded = phone && !open;
  const pm = dayMins(doc.cells).total;
  const obj = [...doc.obj.tec, ...doc.obj.tac].join(' · ') + (doc.obj.text ? `${doc.obj.tec.length + doc.obj.tac.length ? ' — ' : ''}${doc.obj.text}` : '');
  const set = (patch: Partial<SessionEval>) => onChange((d) => ({ ...d, eval: { ...(d.eval ?? emptyEval()), ...patch } }));
  const num = (v: string, max: number) => (v === '' ? undefined : Math.max(0, Math.min(max, Number(v))));
  const load = e.real !== undefined && e.rpe !== undefined ? Math.round(e.real * e.rpe) : null;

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
      <p className="hint">Complétala después de entrenar. Queda ligada a esta planificación y la ve el supervisor.</p>
      <div className="evobj">
        <b>Objetivo planificado:</b> {obj || <span className="hint">Sin objetivo registrado en la planificación</span>}
        {pm ? <span className="chip" style={{ marginLeft: 6 }}>Duración planificada: {pm} min</span> : null}
      </div>
      <div className="evg">
        <div className="fld">
          Cumplimiento del objetivo
          <div className="evcum" role="radiogroup" aria-label="Cumplimiento del objetivo">
            {EV_CUM.map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={e.cum === v} className={`evc ${e.cum === v ? 'on' : ''}`} onClick={() => set({ cum: e.cum === v ? '' : v })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="fld">
          Duración real (min)
          <input type="number" min={0} max={600} inputMode="numeric" value={e.real ?? ''} placeholder={pm ? String(pm) : ''} onChange={(ev) => set({ real: num(ev.target.value, 600) })} />
        </label>
        <label className="fld">
          Deportistas presentes
          <input
            type="number"
            min={0}
            max={100}
            inputMode="numeric"
            value={e.present ?? ''}
            placeholder={presentCount ? String(presentCount) : ''}
            onChange={(ev) => set({ present: num(ev.target.value, 100) })}
          />
        </label>
        <label className="fld">
          RPE de la sesión (0 a 10)
          <input type="number" min={0} max={10} step={0.5} inputMode="decimal" value={e.rpe ?? ''} onChange={(ev) => set({ rpe: num(ev.target.value, 10) })} />
        </label>
      </div>
      <p className="evload" aria-live="polite">
        {load !== null ? (
          <>
            Carga interna estimada: <b>{load}</b> unidades (duración real × RPE)
          </>
        ) : (
          'Carga interna: completa duración real y RPE'
        )}
      </p>
      <div className="evg2">
        {(
          [
            ['pos', 'Aspectos positivos'],
            ['mej', 'Aspectos por mejorar'],
            ['ok', 'Ejercicios que funcionaron'],
            ['mod', 'Modificaciones realizadas'],
            ['next', 'Observaciones para la siguiente sesión'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className={`fld ${k === 'next' ? 'evwide' : ''}`}>
            {label}
            <textarea rows={2} value={e[k]} onChange={(ev) => set({ [k]: ev.target.value })} />
          </label>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
        <Button
          variant="accent"
          onClick={() => {
            if (e.cum === '' || e.rpe === undefined || e.real === undefined) {
              setMsg('Completa cumplimiento, duración real y RPE para marcarla como evaluada.');
              return;
            }
            setMsg('');
            set({ done: true, at: Date.now() });
          }}
        >
          {e.done ? 'Guardar cambios de la evaluación' : 'Marcar como evaluada'}
        </Button>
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
