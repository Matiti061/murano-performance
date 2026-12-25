// Llena el plan de juego con la estadística del rival (.dvw): rotaciones, costumbres del armador y atacantes.
// Son conteos de lo que hizo en esos partidos; el entrenador los revisa y los cambia.

import type { GamePlan, GpAttacker, GpRotation, GpTarget, GpZone } from './types';
import { parseScout, type DvAction, type DvData, type Side } from './dvw';
import { ATT_ZONES, blankAttacker, MAX_ATT, numLabel, ROT_ORDER, SET_ZONES, rotationFilled, rotationOf, rvIndex, setRival, suggestion, TIPS } from './gameplan';
import { plural } from '../lib/util';

export interface ScoutSource {
  dv: DvData;
  /** Lado del rival en ese archivo. */
  side: Side;
}

interface Receiver {
  num: string;
  good: number;
  tot: number;
}
interface RotFacts {
  sets: string[];
  block: string;
  note: string;
}
export interface Scouting {
  matches: number;
  attacks: number;
  /** Titulares en el orden de `GamePlan.rv`; vacío si los archivos no traen la formación. */
  rv: string[] | null;
  libero: string;
  /** Falso si no juega con un solo armador. */
  auto: boolean;
  /** Con su armador en zona 1, en zona 2 va el central y no el punta. */
  cp: boolean;
  worst: Receiver | null;
  best: Receiver | null;
  rot: Record<number, RotFacts>;
  setter: { bad: string; second: string; late: string };
  att: GpAttacker[];
  /** Algún archivo anota conos y no zonas: sus direcciones no se usan. */
  cones: boolean;
}

/** Con menos ataques que esto no se saca una conclusión. */
const MIN = 5;
const COURT: Record<number, [number, number]> = {
  1: [7.5, 16.5],
  2: [7.5, 10.5],
  3: [4.5, 10.5],
  4: [1.5, 10.5],
  5: [1.5, 16.5],
  6: [4.5, 16.5],
  7: [1.5, 13.5],
  8: [4.5, 13.5],
  9: [7.5, 13.5],
};
/** Subzonas de DataVolley, mirando a la red: A atrás derecha, B adelante derecha, C adelante izquierda, D atrás izquierda. */
const SUB: Record<string, [number, number]> = { A: [0.75, 0.75], B: [0.75, -0.75], C: [-0.75, -0.75], D: [-0.75, 0.75] };
const RIGHT = [1, 2, 9];
const LEFT = [4, 5, 7];

const count = <K,>(list: K[]) => {
  const m = new Map<K, number>();
  for (const k of list) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const setZone = (z: GpZone) => (z === '4' ? 'Zona 4' : z === '3' ? 'Centro' : z === '2' ? 'Zona 2' : 'Zagueros');
const BLOCK: Record<string, string> = {
  'Zona 4': 'Doble en su zona 4',
  Centro: 'Cerrar el centro',
  'Zona 2': 'Doble en su zona 2',
  Zagueros: 'Atentos a su ataque de zagueros',
};

const BY: Record<string, string> = { 'Zona 4': 'por zona 4', Centro: 'por el centro', 'Zona 2': 'por zona 2', Zagueros: 'de zagueros' };

/** Por dónde ataca. Si se sabe dónde estaba el jugador, se distingue delantero de zaguero. */
function origin(a: DvAction, six: string[] | null): GpZone | null {
  if (a.sz === null) return null;
  const at = six && a.player !== null ? six.indexOf(String(a.player)) + 1 : 0;
  const back = at ? at === 1 || at >= 5 : ![2, 3, 4].includes(a.sz);
  if (LEFT.includes(a.sz)) return back ? '5' : '4';
  if (RIGHT.includes(a.sz)) return back ? '1' : '2';
  return back ? '6' : '3';
}

interface Attack {
  num: string;
  z: GpZone | null;
  rot: number;
  a: DvAction;
  /** Archivo y jugada, para seguir la secuencia. */
  key: string;
  late: boolean;
  dir: boolean;
}

export function scoutRival(sources: ScoutSource[]): Scouting {
  const attacks: Attack[] = [];
  const seats: Map<string, number>[] = Array.from({ length: 6 }, () => new Map());
  const setters: string[] = [];
  const liberos: string[] = [];
  const badPass = new Set<string>();
  const rec = new Map<string, Receiver>();
  const so = new Map<number, [number, number]>();
  let frontSetter = 0;
  let known = 0;

  sources.forEach(({ dv, side }, i) => {
    const { actions, rallies } = parseScout(dv.scout);
    const sixAt = (r: number) => {
      const six = dv.lineups?.[r]?.split('/')[side]?.split(',');
      return six?.length === 6 ? six : null;
    };
    const lib = new Set(dv.players.filter((p) => p.side === side && p.libero).map((p) => String(p.number)));
    rallies.forEach((r, n) => {
      const setter = r.rot[side];
      if (r.serving !== null && r.serving !== side) {
        const s = so.get(setter) ?? [0, 0];
        so.set(setter, [s[0] + (r.won === side ? 1 : 0), s[1] + 1]);
      }
      const six = sixAt(n);
      if (!six) return;
      known++;
      if (setter >= 2 && setter <= 4) frontSetter++;
      six.forEach((num, k) => {
        if (lib.has(num)) return;
        const seat = seats[rvIndex(k + 1, setter)];
        seat.set(num, (seat.get(num) ?? 0) + 1);
      });
    });
    for (const a of actions) {
      if (a.side !== side) continue;
      const num = a.player === null ? '' : String(a.player);
      const key = `${i}-${a.rally}`;
      if (a.skill === 'E' && num) setters.push(num);
      if (a.skill === 'R') {
        if (a.ev === '-' || a.ev === '!' || a.ev === '/') badPass.add(key);
        if (num) {
          const x = rec.get(num) ?? { num, good: 0, tot: 0 };
          x.tot++;
          if (a.ev === '#' || a.ev === '+') x.good++;
          rec.set(num, x);
          if (lib.has(num)) liberos.push(num);
        }
      }
      // «O» son pelotas pasadas de cualquier forma: no dicen por dónde arma
      if (a.skill !== 'A' || a.type === 'O') continue;
      const r = rallies[a.rally];
      attacks.push({
        num,
        z: origin(a, sixAt(a.rally)),
        rot: r?.rot[side] ?? 0,
        a,
        key,
        late: Boolean(r) && r.set < 5 && Math.max(r.home, r.vis) > 20,
        dir: !dv.cones,
      });
    }
  });

  // Titulares: quien más estuvo en cada lugar, sin repetir a nadie
  let rv: string[] | null = null;
  if (known) {
    const out = ['', '', '', '', '', ''];
    const all = seats.flatMap((m, k) => [...m.entries()].map(([num, n]) => ({ k, num, n }))).sort((x, y) => y.n - x.n);
    for (const x of all) if (!out[x.k] && !out.includes(x.num)) out[x.k] = x.num;
    rv = out;
  }
  // En un 5-1 el armador pasa por las seis zonas; en un 6-2 o 4-2 siempre está atrás o siempre adelante
  const front = known ? frontSetter / known : 0.5;
  const auto = known < 30 || (front > 0.1 && front < 0.9);
  const setterNum = (auto && rv?.[0]) || count(setters)[0]?.[0] || '';
  // Los toques del armador no cuentan como armado
  const real = attacks.filter((x) => x.num !== setterNum);

  const middle = (k: number) => {
    const l = real.filter((x) => rv && x.num && x.num === rv[k] && x.z);
    return l.length ? l.filter((x) => x.z === '3').length / l.length : null;
  };
  const avg = (p: number, q: number) => {
    const v = [middle(p), middle(q)].filter((x) => x !== null);
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
  };
  const [near, far] = [avg(1, 4), avg(2, 5)];
  const cp = auto && near !== null && far !== null && near > far + 0.2;

  const rot: Record<number, RotFacts> = {};
  if (auto)
    for (const z of ROT_ORDER) {
      const l = real.filter((x) => x.rot === z && x.z).map((x) => setZone(x.z!));
      const by = count(l);
      const s = so.get(z);
      if (!l.length && !s) continue;
      const enough = l.length >= MIN;
      const [top, n] = by[0] ?? ['', 0];
      rot[z] = {
        sets: enough ? by.filter(([, c]) => c >= 2 && c / l.length >= 0.3).slice(0, 2).map(([k]) => k).sort((p, q) => SET_ZONES.indexOf(p) - SET_ZONES.indexOf(q)) : [],
        block: !enough ? '' : n / l.length >= 0.4 && (by[1]?.[1] ?? 0) < n * 0.75 ? BLOCK[top] : 'Reparte: esperar el armado y leer el pase',
        note: [
          l.length && `Atacó ${by.map(([k, c]) => `${c} ${BY[k]}`).join(', ')}.`,
          s && `Recibiendo, ganó ${s[0]} de ${s[1]} puntos.`,
        ]
          .filter(Boolean)
          .join(' '),
      };
    }

  const share = (l: Attack[], label: (x: Attack) => string) => {
    const by = count(l.map(label).filter(Boolean));
    return l.length >= MIN && by.length ? `${by[0][0]}: ${by[0][1]} de ${l.length}` : '';
  };
  const firsts = new Map<string, Attack>();
  for (const x of real) if (!firsts.has(x.key)) firsts.set(x.key, x);
  let again = 0;
  let chances = 0;
  real.forEach((x, k) => {
    const y = real[k + 1];
    if (!y || y.key !== x.key || !x.num || !y.num) return;
    chances++;
    if (x.num === y.num) again++;
  });

  const receivers = [...rec.values()].filter((x) => x.tot >= 8).sort((x, y) => x.good / x.tot - y.good / y.tot);
  const [lo, hi] = [receivers[0], receivers[receivers.length - 1]];
  const clear = lo && hi && hi.good / hi.tot - lo.good / lo.tot >= 0.1;

  return {
    matches: sources.length,
    attacks: real.length,
    rv: auto ? rv : null,
    libero: count(liberos)[0]?.[0] ?? '',
    auto,
    cp,
    worst: clear ? lo : null,
    best: clear ? hi : null,
    rot,
    setter: {
      bad: share([...firsts.values()].filter((x) => badPass.has(x.key) && x.z), (x) => setZone(x.z!)),
      second: chances < MIN ? '' : again * 2 > chances ? `Repite con el mismo atacante: ${again} de ${chances}` : `Cambia de atacante: ${chances - again} de ${chances}`,
      late: share(real.filter((x) => x.late), (x) => numLabel(x.num)),
    },
    att: topAttackers(real),
    cones: sources.some((x) => x.dv.cones),
  };
}

/** Los tres que más atacan, cada uno por la zona que más usa. */
function topAttackers(list: Attack[]): GpAttacker[] {
  return count(list.map((x) => x.num).filter(Boolean))
    .filter(([, n]) => n >= MIN)
    .slice(0, 3)
    .flatMap(([num]) => {
      const zone = count(list.flatMap((x) => (x.num === num && x.z ? [x.z] : [])))[0]?.[0];
      if (!zone) return [];
      const l = list.filter((x) => x.num === num && x.z === zone);
      const pts = l.filter((x) => x.a.ev === '#').length;
      const bad = l.filter((x) => x.a.ev === '=' || x.a.ev === '/').length;
      // En los errores y bloqueos la zona final no dice hacia dónde quería pegar
      const dirs = l.filter((x) => x.dir && x.a.ez !== null && x.a.ev !== '=' && x.a.ev !== '/');
      const [crossSide, lineSide] = zone === '4' ? [LEFT, RIGHT] : [RIGHT, LEFT];
      const cross = dirs.filter((x) => crossSide.includes(x.a.ez!)).length;
      const line = dirs.filter((x) => lineSide.includes(x.a.ez!)).length;
      const wing = (zone === '4' || zone === '2') && dirs.length >= MIN;
      const soft = l.filter((x) => x.a.sub === 'T' || x.a.sub === 'P').length;
      return [
        {
          ...blankAttacker(),
          num,
          zone,
          targets: targets(dirs),
          style: [
            `${l.length} ataques: ${plural(pts, 'punto', 'puntos')} y ${plural(bad, 'error o bloqueo', 'errores o bloqueos')}.`,
            wing && (Math.abs(cross - line) < 2 ? 'Reparte entre cruzado y línea.' : `Pega más ${cross > line ? 'cruzado' : 'por la línea'} (cruzado ${cross}, línea ${line}).`),
          ]
            .filter(Boolean)
            .join(' '),
          block: !wing ? '' : cross / dirs.length >= 0.5 ? 'Quitar la diagonal' : line / dirs.length >= 0.5 ? 'Quitar la línea' : '',
          watch: soft >= 2 && soft / l.length >= 0.15 ? `Toque o colocada: ${soft} de ${l.length}` : '',
        },
      ];
    });
}

function targets(dirs: Attack[]): GpTarget[] {
  if (dirs.length < 3) return [];
  return count(dirs.map((x) => x.a.ez!))
    .filter(([, n], i) => i === 0 || (n >= 2 && n / dirs.length >= 0.12))
    .slice(0, 3)
    .map(([ez, n], i) => {
      const pts = dirs.filter((x) => x.a.ez === ez).map((x) => SUB[x.a.esz] ?? [0, 0]);
      const mean = (k: 0 | 1) => Math.round((COURT[ez][k] + pts.reduce((s, p) => s + p[k], 0) / pts.length) * 10) / 10;
      return { x: mean(0), y: mean(1), k: i === 0 || n / dirs.length >= 0.3 ? 'main' : 'some' };
    });
}

/** ¿Ya hay algo del rival escrito en el plan? */
export const rivalFilled = (gp: GamePlan) =>
  gp.rv.some(Boolean) || Boolean(gp.libero) || gp.att.length > 0 || ROT_ORDER.some((z) => rotationFilled(rotationOf(gp, z))) || Object.values(gp.setter).some(Boolean);

/** Pasa lo encontrado al plan. Sin `replace` respeta lo que escribió el entrenador. */
export function applyScouting(gp: GamePlan, s: Scouting, replace: boolean): GamePlan {
  const free = (now: string, tip = '') => replace || !now.trim() || now === tip;
  let next: GamePlan = gp;
  if (!s.auto && (replace || !gp.rv.some(Boolean))) next = { ...next, auto: false };
  if (s.rv && (replace || !gp.rv.some(Boolean))) next = setRival({ ...next, auto: true }, { rv: s.rv, cp: s.cp });
  if (s.libero && free(gp.libero)) next = setRival(next, { libero: s.libero });

  if (next.auto && s.auto) {
    const rot = { ...next.rot };
    for (const z of ROT_ORDER) {
      const tip = suggestion(next, z);
      const r: GpRotation = { ...rotationOf(next, z) };
      const f = s.rot[z];
      const who = (x: Receiver) => {
        const i = next.rv.indexOf(x.num);
        return `${numLabel(x.num)}${i >= 0 ? ` en zona ${((i + z - 1) % 6) + 1}` : x.num === next.libero ? ', líbero' : ''}: recibe bien ${x.good} de ${x.tot}`;
      };
      const found = { serve: s.worst ? who(s.worst) : '', avoid: s.best ? who(s.best) : '', block: f?.block ?? '' };
      for (const k of TIPS) if (found[k] && free(r[k], tip[k])) r[k] = found[k];
      if (f?.sets.length && (replace || !r.sets.length)) r.sets = f.sets;
      if (f?.note && free(r.note)) r.note = f.note;
      if (rotationFilled(r)) rot[z] = r;
    }
    next = { ...next, rot };
  }

  const setter = { ...next.setter };
  for (const k of ['bad', 'second', 'late'] as const) if (s.setter[k] && free(setter[k])) setter[k] = s.setter[k];
  const has = (l: GpAttacker[], a: GpAttacker) => l.some((x) => x.num === a.num);
  const att = replace ? [...s.att, ...gp.att.filter((a) => !has(s.att, a))] : [...gp.att, ...s.att.filter((a) => !has(gp.att, a))];
  return { ...next, setter, att: att.slice(0, MAX_ATT) };
}

export const zoneName = (z: GpZone) => ATT_ZONES.find((x) => x.k === z)!.t;
