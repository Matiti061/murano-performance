import { useState } from 'react';
import { ArrowRight, Presentation, X } from 'lucide-react';
import type { PlanDoc } from '../../data/types';
import { attackerFilled, frontAttackers, gpOf, GP_SECTIONS, numLabel, ROLE_NAME, ROT_ORDER, rotationFilled, rotationOf } from '../../data/gameplan';
import { QuickBoard } from '../../components/QuickBoard';
import { Button, IconButton, Segmented } from '../../components/ui';
import { goBack } from '../../lib/router';
import { AttackCourt, attackerTitle, Legend } from './Attackers';
import { nextRotation, RotationPicker } from './Rotations';

type Tab = 'rot' | 'att' | 'tf';

function Line({ label, text, big }: { label: string; text: string; big?: boolean }) {
  if (!text.trim()) return null;
  return (
    <div className={`mp-line ${big ? 'big' : ''}`}>
      <span>{label}</span>
      <b>{text}</b>
    </div>
  );
}

/** Para leer de pie, al lado de la cancha: una rotación a la vez y en letra grande. */
export function CourtMode({ doc }: { doc: PlanDoc }) {
  const gp = gpOf(doc);
  const [tab, setTab] = useState<Tab>('rot');
  const [z, setZ] = useState(ROT_ORDER[0]);
  const [board, setBoard] = useState(false);
  const r = rotationOf(gp, z);
  const sections = GP_SECTIONS.filter((s) => gp.text[s.k]?.trim());
  const att = gp.att.filter(attackerFilled);
  const { bad, second, late } = gp.setter;

  return (
    <div className="mp-live">
      <header>
        <b>{doc.name}</b>
        <Button size="sm" icon={Presentation} onClick={() => setBoard(true)}>
          Pizarra
        </Button>
        <IconButton icon={X} label="Salir de la vista de cancha" onClick={() => goBack(`partidos/plan/${doc.id}`)} />
      </header>
      <Segmented
        label="Qué ver"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'rot', label: 'Rotación' },
          { value: 'att', label: 'Atacantes' },
          { value: 'tf', label: 'Tiempo fuera' },
        ]}
      />

      {tab === 'rot' && (
        <>
          <RotationPicker gp={gp} value={z} onChange={setZ} />
          <div className="mp-now" aria-live="polite">
            {gp.auto ? (
              <div className="mp-front">
                <span>Atacan adelante</span>
                <ul>
                  {frontAttackers(gp, z)
                    .sort((a, b) => a.zone - b.zone)
                    .map((p) => (
                      <li key={p.zone}>
                        <b>{p.num ? numLabel(p.num) : ROLE_NAME[p.role]}</b>
                        {p.num && <small>{ROLE_NAME[p.role]}</small>}
                        <small>zona {p.zone}</small>
                      </li>
                    ))}
                </ul>
              </div>
            ) : (
              <Line label="Atacan adelante" text={r.front} />
            )}
            <Line label="Sacar a" text={r.serve} big />
            <Line label="Si no se puede" text={r.alt} />
            <Line label="Evitar" text={r.avoid} />
            <Line label="Bloqueo" text={r.block} big />
            <Line label="Arma más por" text={r.sets.join(' · ')} />
            <Line label="Nota" text={r.note} />
            {!rotationFilled(r) && <p className="hint">No hay notas para esta rotación. Se escriben en el plan, en «Rotaciones».</p>}
          </div>
          <Button variant="accent" size="lg" block icon={ArrowRight} onClick={() => setZ(nextRotation(z))}>
            El rival rotó
          </Button>
        </>
      )}

      {tab === 'att' &&
        (att.length ? (
          <>
            <Legend />
            <div className="mp-att">
              {att.map((a) => (
                <section key={a.id} className="dcard">
                  <b className="dtitle">{attackerTitle(a)}</b>
                  <AttackCourt a={a} />
                  <Line label="Bloqueo" text={a.block} />
                  <Line label="Defensa" text={a.defense} />
                  <Line label="Ojo con" text={a.watch} />
                  <Line label="Cómo es" text={a.style} />
                </section>
              ))}
            </div>
          </>
        ) : (
          <p className="hint">No hay atacantes anotados en este plan.</p>
        ))}

      {tab === 'tf' && (
        <div className="mp-now">
          {sections.map((s) => (
            <Line key={s.k} label={s.t} text={gp.text[s.k]!} />
          ))}
          <Line label="Su armador/a con mal pase" text={bad} />
          <Line label="Su armador/a si no hizo el punto" text={second} />
          <Line label="Su armador/a desde el punto 20" text={late} />
          {!sections.length && !bad && !second && !late && <p className="hint">La ficha de este partido está vacía.</p>}
        </div>
      )}
      {board && <QuickBoard onClose={() => setBoard(false)} />}
    </div>
  );
}
