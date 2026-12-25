import type { GamePlan, PlanDoc } from '../../data/types';
import { gpOf } from '../../data/gameplan';
import { parseScout, setsWon } from '../../data/dvw';
import type { Match } from '../../data/types';

export interface GpProps {
  gp: GamePlan;
  /** Solo lectura. */
  ro: boolean;
  set: (fn: (g: GamePlan) => GamePlan) => void;
}

/** Texto que crece con lo que se escribe. */
export function Area({
  label,
  value,
  onChange,
  hint,
  max = 1000,
  wide,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  max?: number;
  wide?: boolean;
}) {
  return (
    <label className={`fld mp-area ${wide ? 'evwide' : ''}`}>
      <b>{label}</b>
      <textarea rows={2} value={value} maxLength={max} placeholder={hint} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export const linkedMatch = (d: PlanDoc, matches: Match[]) => matches.find((m) => m.id === gpOf(d).matchId);

/** Resultado de nuestro lado («Ganado 3 – 1»), del .dvw enlazado o escrito a mano. */
export function resultOf(d: PlanDoc, matches: Match[]): { text: string; won?: boolean } | null {
  const auto = scoutResult(linkedMatch(d, matches));
  if (auto) return auto;
  const t = gpOf(d).ev.result.trim();
  return t ? { text: t } : null;
}

/** Resultado según la estadística; null si no se sabe cuál es nuestro equipo o no tiene sets terminados. */
export function scoutResult(m: Match | undefined): { text: string; won?: boolean } | null {
  if (!m?.ours) return null;
  const [h, v] = setsWon(m.dv, parseScout(m.dv.scout));
  const [us, them] = m.ours === 'home' ? [h, v] : [v, h];
  if (us === them) return us ? { text: `${us} – ${them}` } : null;
  return { text: `${us > them ? 'Ganado' : 'Perdido'} ${us} – ${them}`, won: us > them };
}
