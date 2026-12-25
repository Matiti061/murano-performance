import { useState, type MouseEvent } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { GpAttacker, GpPoint, GpTarget, GpZone } from '../../data/types';
import { attackerFilled, attackX, ATT_ZONES, blankAttacker, defenseOf, MAX_ATT, MAX_TARGETS, numLabel } from '../../data/gameplan';
import { Court } from '../../components/Court';
import { Button, Segmented } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { Area, type GpProps } from './common';

const COLOR = { main: '#d9581a', some: '#0a6fb0' } as const;
const NET_Y = 8.6;

export const attackerTitle = (a: GpAttacker) => `${numLabel(a.num) || 'Sin número'} · ${ATT_ZONES.find((z) => z.k === a.zone)!.t}`;

/** Hacia dónde pega un atacante rival, visto desde nuestra cancha. */
export function AttackCourt({ a, onTap }: { a: GpAttacker; onTap?: (p: GpPoint) => void }) {
  const x0 = attackX(a.zone);
  const d = defenseOf(a);
  const cone = (t: GpTarget) => {
    const [dx, dy] = [t.x - x0, t.y - NET_Y];
    const len = Math.hypot(dx, dy) || 1;
    const [nx, ny] = [(-dy / len) * 0.95, (dx / len) * 0.95];
    return `${x0},${NET_Y} ${t.x + nx},${t.y + ny} ${t.x - nx},${t.y - ny}`;
  };
  const tap = (e: MouseEvent<HTMLDivElement>) => {
    const svg = e.currentTarget.querySelector('svg');
    const m = svg?.getScreenCTM();
    if (!onTap || !m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    onTap({ x: Math.round(Math.min(10, Math.max(-1, p.x)) * 10) / 10, y: Math.round(Math.min(19, Math.max(9.4, p.y)) * 10) / 10 });
  };
  const main = a.targets.filter((t) => t.k === 'main').length;
  const court = (
    <Court view="half" label={`${attackerTitle(a)}: ${main} direcciones más seguidas y ${a.targets.length - main} a veces`}>
      {[...a.targets].sort((p, q) => (p.k === q.k ? 0 : p.k === 'some' ? -1 : 1)).map((t, i) => (
        <polygon key={i} points={cone(t)} fill={COLOR[t.k]} fillOpacity={0.55} stroke={COLOR[t.k]} strokeWidth={0.07} strokeDasharray={t.k === 'some' ? '0.3 0.2' : undefined} strokeLinejoin="round" />
      ))}
      {([['1', d.z1], ['5', d.z5], ['6', d.z6]] as const).map(([z, p]) => (
        <g key={z} transform={`translate(${p.x} ${p.y})`}>
          <circle r={0.56} fill="#0b1f3a" stroke="#ffffff" strokeWidth={0.07} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={0.6} fontWeight={700} fill="#ffffff" fontFamily="'Montserrat', system-ui, sans-serif">
            {z}
          </text>
        </g>
      ))}
      <g transform={`translate(${x0} ${NET_Y})`}>
        <circle r={0.56} fill="#ffffff" stroke="#0b1f3a" strokeWidth={0.09} />
        <text textAnchor="middle" dominantBaseline="central" fontSize={0.56} fontWeight={700} fill="#0b1f3a" fontFamily="'Montserrat', system-ui, sans-serif">
          {a.num || '?'}
        </text>
      </g>
    </Court>
  );
  // Un clic (no «pointer») para que en el celular se pueda deslizar la página sobre la cancha
  return onTap ? (
    <div className="mp-tap" onClick={tap}>
      {court}
    </div>
  ) : (
    court
  );
}

export function Legend() {
  return (
    <p className="mp-leg">
      <i style={{ background: COLOR.main }} /> Más seguido <i style={{ background: COLOR.some }} /> A veces <i style={{ background: '#0b1f3a' }} /> Nuestra defensa
    </p>
  );
}

type Mode = 'main' | 'some' | 'def';

export function Attackers({ gp, ro, set }: GpProps) {
  const add = () => set((g) => (g.att.length < MAX_ATT ? { ...g, att: [...g.att, blankAttacker()] } : g));
  return (
    <>
      <p className="hint mp-gap">Elige a los dos o tres que más daño hacen. Se ven desde nuestra cancha: su zona 4 queda a la derecha.</p>
      <div className="mp-att">
        {gp.att.map((a) => (
          <AttackerCard key={a.id} a={a} ro={ro} set={set} />
        ))}
        {!ro && gp.att.length < MAX_ATT && (
          <button type="button" className="hcard add mp-add" onClick={add}>
            <Plus size={26} aria-hidden />
            <b>Agregar atacante</b>
            {gp.att.length >= 3 && <span className="hint">Ya llevas {gp.att.length}: con tres suele bastar para la charla.</span>}
          </button>
        )}
        {ro && !gp.att.length && <p className="hint">Este plan no tiene atacantes anotados.</p>}
      </div>
    </>
  );
}

function AttackerCard({ a, ro, set }: { a: GpAttacker; ro: boolean; set: GpProps['set'] }) {
  const { confirm, toast } = useFeedback();
  const [mode, setMode] = useState<Mode>('main');
  const put = (p: Partial<GpAttacker>) => set((g) => ({ ...g, att: g.att.map((x) => (x.id === a.id ? { ...x, ...p } : x)) }));
  const near = (p: GpPoint, q: GpPoint) => Math.hypot(p.x - q.x, p.y - q.y);

  const tap = (p: GpPoint) => {
    if (mode === 'def') {
      const d = defenseOf(a);
      const k = (['z1', 'z5', 'z6'] as const).reduce((m, x) => (near(d[x], p) < near(d[m], p) ? x : m));
      return put({ def: { ...d, [k]: p } });
    }
    const hit = a.targets.findIndex((t) => near(t, p) < 0.9);
    if (hit >= 0) return put({ targets: a.targets.filter((_, i) => i !== hit) });
    if (a.targets.length >= MAX_TARGETS) return toast(`Máximo ${MAX_TARGETS} direcciones. Toca el final de una para quitarla.`, 'info');
    put({ targets: [...a.targets, { ...p, k: mode }] });
  };

  const remove = async () => {
    if (attackerFilled(a) && !(await confirm({ title: `¿Quitar a ${attackerTitle(a)}?`, text: 'Se borran sus direcciones y notas de este plan.', confirmLabel: 'Quitar', danger: true }))) return;
    set((g) => ({ ...g, att: g.att.filter((x) => x.id !== a.id) }));
  };

  return (
    <section className="dcard">
      <fieldset disabled={ro} className="mp-fs">
        <div className="mp-atthead">
          <label className="fld">
            Número
            <input inputMode="numeric" maxLength={3} value={a.num} placeholder="N.º" onChange={(e) => put({ num: e.target.value.replace(/\D/g, '') })} />
          </label>
          <label className="fld">
            Ataca por
            <select value={a.zone} onChange={(e) => put({ zone: e.target.value as GpZone })}>
              {ATT_ZONES.map((z) => (
                <option key={z.k} value={z.k}>
                  {z.t}
                </option>
              ))}
            </select>
          </label>
          {!ro && (
            <button type="button" className="icon-btn" onClick={remove} aria-label={`Quitar a ${attackerTitle(a)}`} title="Quitar">
              <Trash2 size={18} aria-hidden />
            </button>
          )}
        </div>
      </fieldset>
      {!ro && (
        <Segmented
          size="sm"
          label="Qué marcas al tocar la cancha"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'main', label: 'Más seguido' },
            { value: 'some', label: 'A veces' },
            { value: 'def', label: 'Defensa' },
          ]}
        />
      )}
      <AttackCourt a={a} onTap={ro ? undefined : tap} />
      <Legend />
      {!ro && (
        <p className="hint">
          {mode === 'def' ? 'Toca dónde quieres que se pare la defensa: se mueve quien esté más cerca.' : 'Toca la cancha donde cae la pelota. Para quitar una dirección, toca su final.'}
          {mode === 'def' && a.def && (
            <Button size="sm" icon={RotateCcw} onClick={() => put({ def: undefined })}>
              Volver al lugar habitual
            </Button>
          )}
        </p>
      )}
      <fieldset disabled={ro} className="mp-fs">
        <Area label="Cómo es" value={a.style} max={300} hint="Ej.: pega fuerte, casi siempre cruzado" onChange={(style) => put({ style })} />
        <Area label="Bloqueo" value={a.block} max={300} hint="Ej.: quitar la diagonal" onChange={(block) => put({ block })} />
        <Area label="Defensa" value={a.defense} max={300} hint="Ej.: zona 1 cuida la línea" onChange={(defense) => put({ defense })} />
        <Area label="Ojo con" value={a.watch} max={300} hint="Ej.: toque corto si el pase viene bajo" onChange={(watch) => put({ watch })} />
      </fieldset>
    </section>
  );
}
