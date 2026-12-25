import { useState } from 'react';
import { ArrowRight, Lightbulb } from 'lucide-react';
import type { GamePlan, GpRotation } from '../../data/types';
import { applySuggestions, rivalOnCourt, ROLE_NAME, ROT_ORDER, rotationFilled, rotationOf, rvIndex, SET_ZONES, setRival } from '../../data/gameplan';
import { Button, Segmented, Switch } from '../../components/ui';
import { Area, type GpProps } from './common';

/** Vista desde nuestra cancha: su fondo arriba y la red abajo. */
const GRID = [1, 6, 5, 2, 3, 4];

/** Botones con las seis rotaciones, en el orden en que se juegan. */
export function RotationPicker({ gp, value, onChange }: { gp: GamePlan; value: number; onChange: (z: number) => void }) {
  return (
    <div className="mp-rot">
      <span id="mp-rot-l">{gp.auto ? 'Armador/a rival en zona' : 'Rotación del rival'}</span>
      <div role="group" aria-labelledby="mp-rot-l">
        {ROT_ORDER.map((z) => (
          <button key={z} type="button" aria-pressed={z === value} className={rotationFilled(rotationOf(gp, z)) ? 'has' : ''} onClick={() => onChange(z)}>
            {z}
          </button>
        ))}
      </div>
    </div>
  );
}
export const nextRotation = (z: number) => ROT_ORDER[(ROT_ORDER.indexOf(z) + 1) % 6];

export function Rotations({ gp, ro, set }: GpProps) {
  const [z, setZ] = useState(ROT_ORDER[0]);
  const r = rotationOf(gp, z);
  const put = (p: Partial<GpRotation>) => set((g) => ({ ...g, rot: { ...g.rot, [z]: { ...rotationOf(g, z), ...p } } }));
  const six = rivalOnCourt(gp, z);

  return (
    <div className="mp-cols">
      <section className="dcard">
        <h3>Rotaciones del rival</h3>
        <RotationPicker gp={gp} value={z} onChange={setZ} />
        {gp.auto && (
          <fieldset disabled={ro} className="mp-fs">
            <p className="hint">Escribe los números una sola vez, en cualquier rotación. Las otras cinco se ordenan solas.</p>
            <div className="mp-six" role="group" aria-label="Equipo rival visto desde nuestra cancha">
              {GRID.map((zone) => {
                const p = six[zone - 1];
                return (
                  <label key={zone} className={`${p.front ? 'front' : ''} ${p.role === 'A' ? 'setter' : ''}`}>
                    <span>Zona {zone}</span>
                    <input
                      inputMode="numeric"
                      maxLength={3}
                      value={p.num}
                      placeholder="N.º"
                      aria-label={`${ROLE_NAME[p.role]} rival, zona ${zone}`}
                      onChange={(e) => {
                        const n = e.target.value.replace(/\D/g, '');
                        set((g) => setRival(g, { rv: g.rv.map((x, i) => (i === rvIndex(zone, z) ? n : x)) }));
                      }}
                    />
                    <small>{ROLE_NAME[p.role]}</small>
                  </label>
                );
              })}
            </div>
            <div className="six-net mp-net" aria-hidden>
              Red · nuestra cancha
            </div>
            <div className="mp-near">
              <span>Cuando su armador/a saca, en zona 2 está</span>
              <Segmented
                size="sm"
                label="Quién está en zona 2 cuando saca su armador/a"
                value={gp.cp ? 'c' : 'p'}
                onChange={(k) => set((g) => setRival(g, { cp: k === 'c' }))}
                options={[
                  { value: 'p', label: 'Punta' },
                  { value: 'c', label: 'Central' },
                ]}
              />
            </div>
            <label className="fld mp-lib">
              Líbero rival
              <input
                inputMode="numeric"
                maxLength={3}
                value={gp.libero}
                placeholder="N.º"
                onChange={(e) => {
                  const libero = e.target.value.replace(/\D/g, '');
                  set((g) => setRival(g, { libero }));
                }}
              />
            </label>
          </fieldset>
        )}
        <fieldset disabled={ro} className="mp-fs">
          <Switch checked={gp.auto} onChange={(auto) => set((g) => ({ ...g, auto }))} label="Juega con un solo armador/a (5-1)" />
          {!gp.auto && <p className="hint">Con otro sistema la app no ubica a sus jugadores: escribe quiénes atacan en cada rotación.</p>}
        </fieldset>
      </section>

      <section className="dcard">
        <h3>{gp.auto ? `Con su armador/a en zona ${z}` : `Rotación ${z}`}</h3>
        <fieldset disabled={ro} className="mp-fs">
          {!gp.auto && <Area label="Quiénes atacan adelante" value={r.front} max={200} onChange={(front) => put({ front })} />}
          <Area label="Sacar a" value={r.serve} max={200} hint="Número o zona" onChange={(serve) => put({ serve })} />
          <Area label="Si no se puede" value={r.alt} max={200} hint="Segunda opción de saque" onChange={(alt) => put({ alt })} />
          <Area label="Evitar" value={r.avoid} max={200} onChange={(avoid) => put({ avoid })} />
          <Area label="Bloqueo" value={r.block} max={200} hint="A quién primero" onChange={(block) => put({ block })} />
          <div className="fld" role="group" aria-label="Por dónde arma más">
            <b>Por dónde arma más</b>
            <div className="evcum">
              {SET_ZONES.map((s) => (
                <button key={s} type="button" className={`evc ${r.sets.includes(s) ? 'on' : ''}`} aria-pressed={r.sets.includes(s)} onClick={() => put({ sets: r.sets.includes(s) ? r.sets.filter((x) => x !== s) : [...r.sets, s] })}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <Area label="Nota" value={r.note} onChange={(note) => put({ note })} />
        </fieldset>
        <div className="dbtns">
          {!ro && gp.auto && (
            <Button icon={Lightbulb} onClick={() => set(applySuggestions)} title="Completa solo lo que está vacío, en las seis rotaciones">
              Llenar con sugerencias
            </Button>
          )}
          <Button icon={ArrowRight} onClick={() => setZ(nextRotation(z))}>
            Siguiente rotación
          </Button>
        </div>
        {!ro && gp.auto && <p className="hint">Las sugerencias son un punto de partida: cámbialas según lo que viste del rival.</p>}
      </section>

      <section className="dcard mp-wide">
        <h3>Costumbres de su armador/a</h3>
        <fieldset disabled={ro} className="mp-fs mp-three">
          <Area label="Con mal pase" value={gp.setter.bad} max={300} hint="Ej.: pelota alta a zona 4" onChange={(bad) => set((g) => ({ ...g, setter: { ...g.setter, bad } }))} />
          <Area label="Si no hizo el punto" value={gp.setter.second} max={300} hint="¿Repite o cambia de atacante?" onChange={(second) => set((g) => ({ ...g, setter: { ...g.setter, second } }))} />
          <Area label="Desde el punto 20" value={gp.setter.late} max={300} hint="¿A quién busca?" onChange={(late) => set((g) => ({ ...g, setter: { ...g.setter, late } }))} />
        </fieldset>
      </section>
    </div>
  );
}
