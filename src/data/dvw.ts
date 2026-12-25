// Lector de archivos .dvw de DataVolley (Data Project) y cálculo de estadísticas.
//
// Un .dvw es un archivo de texto con secciones: [3MATCH], [3TEAMS], [3SET],
// [3PLAYERS-H], [3PLAYERS-V] y [3SCOUT]. Cada línea de [3SCOUT] empieza con un
// código de acción, por ejemplo `*14AH#X5~47CH2`:
//   *  equipo (* local, a visita)     14  número de jugador
//   A  fundamento (S saque, R recepción, A ataque, B bloqueo, D defensa, E armado, F free ball)
//   H  tipo de golpe   #  evaluación (# + ! - / =)
//   X5 combinación / llamada   ~ objetivo   4 zona de inicio   7 zona final   C subzona
//   H  subtipo   2  cantidad de bloqueadores   …  código especial
// Además hay líneas de punto (`*p12:10`), de rotación (`*z3`), cambios (`*c06:12`)
// y fin de set (`**1set`).

export type Side = 0 | 1; // 0 local · 1 visita
export type Skill = 'S' | 'R' | 'A' | 'B' | 'D' | 'E' | 'F';
export type Ev = '#' | '+' | '!' | '-' | '/' | '=';

export interface DvTeam {
  name: string;
  coach: string;
  sets: number;
}

export interface DvSet {
  partial: string[];
  final: string;
  minutes?: number;
}

export interface DvPlayer {
  side: Side;
  number: number;
  name: string;
  role: string;
  libero: boolean;
  /** Sets en los que jugó (según la planilla de inicio). */
  sets: number;
}

/** Datos del partido que se guardan (el scout queda como lista de códigos). */
export interface DvData {
  date: string;
  time: string;
  season: string;
  league: string;
  phase: string;
  teams: [DvTeam, DvTeam];
  sets: DvSet[];
  players: DvPlayer[];
  scout: string[];
  /** Quiénes estaban en cancha en cada punto: zonas 1 a 6 del local, «/» y zonas 1 a 6 de la visita. */
  lineups?: string[];
  /** El archivo anota la dirección de ataque en conos y no en zonas. */
  cones?: boolean;
}

export interface DvAction {
  side: Side;
  player: number | null;
  skill: Skill;
  type: string;
  ev: Ev;
  combo: string;
  target: string;
  sz: number | null;
  ez: number | null;
  esz: string;
  sub: string;
  blockers: string;
  special: string;
  set: number;
  rally: number;
}

export interface DvRally {
  set: number;
  serving: Side | null;
  won: Side;
  home: number;
  vis: number;
  /** Posición del armador (rotación) de cada equipo al empezar el rally. */
  rot: [number, number];
}

export interface DvParsed {
  actions: DvAction[];
  rallies: DvRally[];
}

export const SKILL_LABEL: Record<Skill, string> = {
  S: 'Saque',
  R: 'Recepción',
  A: 'Ataque',
  B: 'Bloqueo',
  D: 'Defensa',
  E: 'Armado',
  F: 'Free ball',
};

export const ROLE_LABEL: Record<string, string> = {
  '1': 'Líbero',
  '2': 'Punta',
  '3': 'Opuesto',
  '4': 'Central',
  '5': 'Armador',
};

const EVS = new Set(['#', '+', '!', '-', '/', '=']);

/** Lee el archivo respetando la codificación (UTF-8 o Windows-1252, la habitual de DataVolley). */
export function decodeDvw(buf: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder('windows-1252').decode(buf);
  }
}

function sections(text: string) {
  const out = new Map<string, string[]>();
  let cur = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    const m = /^\[3([A-Z0-9-]+)\]/.exec(line);
    if (m) {
      cur = m[1];
      if (!out.has(cur)) out.set(cur, []);
      continue;
    }
    if (cur) out.get(cur)!.push(line);
  }
  return out;
}

const clean = (s: string | undefined) => (s ?? '').trim();
/** Nombres en mayúsculas → 'Rivera Hector'; guiones o vacío → ''. */
const nameCase = (s: string) => {
  const t = s.trim();
  if (!t || /^[-–_.\s]+$/.test(t)) return '';
  return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_m: string, a: string, b: string) => a + b.toUpperCase()) : t;
};

/** Convierte el texto de un .dvw en los datos del partido. Lanza un error si no lo es. */
export function parseDvw(text: string): DvData {
  const sec = sections(text);
  if (!sec.has('SCOUT') || !(sec.has('TEAMS') || sec.has('PLAYERS-H'))) throw new Error('dvw.notDvw');

  const match = (sec.get('MATCH') ?? []).find((l) => l.includes(';'))?.split(';') ?? [];
  const teamLines = (sec.get('TEAMS') ?? []).filter((l) => l.includes(';')).map((l) => l.split(';'));
  const team = (f: string[] | undefined, fallback: string): DvTeam => ({
    name: clean(f?.[1]) || fallback,
    sets: Number(f?.[2]) || 0,
    coach: clean(f?.[3]),
  });

  const sets: DvSet[] = (sec.get('SET') ?? [])
    .map((l) => l.split(';'))
    .filter((f) => /true/i.test(f[0] ?? '') && clean(f[4]))
    .map((f) => ({
      partial: [f[1], f[2], f[3]].map((x) => clean(x).replace(/\s+/g, '')).filter(Boolean),
      final: clean(f[4]).replace(/\s+/g, ''),
      minutes: Number(f[5]) || undefined,
    }));

  const players: DvPlayer[] = [];
  for (const [key, side] of [
    ['PLAYERS-H', 0],
    ['PLAYERS-V', 1],
  ] as const) {
    for (const l of sec.get(key) ?? []) {
      const f = l.split(';');
      const number = Number(f[1]);
      if (!l.includes(';') || !Number.isFinite(number)) continue;
      // 0 equipo · 1 número · 2 índice · 3-7 posición inicial en cada set · 8 código
      // 9 apellido · 10 nombre · 11 apodo · 12 rol especial (L, C) · 13 puesto (1 líbero … 5 armador)
      const last = nameCase(clean(f[9]));
      const first = nameCase(clean(f[10]));
      const starts = f.slice(3, 8).map(clean);
      const unknown = /^unknown player/i.test(last);
      players.push({
        side,
        number,
        name: (!unknown && [last, first].filter(Boolean).join(' ')) || `Jugador ${number}`,
        role: /^[1-5]$/.test(clean(f[13])) ? clean(f[13]) : '',
        libero: clean(f[12]).toUpperCase() === 'L' || clean(f[13]) === '1',
        sets: starts.filter((x) => x !== '').length,
      });
    }
  }

  const scout = (sec.get('SCOUT') ?? [])
    .map((l) => clean(l.split(';')[0]).replace(/~+$/, ''))
    .filter(Boolean);
  if (!scout.length) throw new Error('dvw.empty');

  // La formación viene en los campos 14 a 25; vale la del saque
  const lineups: string[] = [];
  let six = '';
  for (const l of sec.get('SCOUT') ?? []) {
    const f = l.split(';').map(clean);
    if (/^[*a]p\d+:\d+/.test(f[0])) {
      lineups.push(six);
      six = '';
    } else if (!six && /^[*a](\d{2}|\$\$)S/.test(f[0])) {
      const on = f.slice(14, 26);
      if (on.length === 12 && on.every((x) => /^\d{1,2}$/.test(x))) six = `${on.slice(0, 6).map(Number).join(',')}/${on.slice(6).map(Number).join(',')}`;
    }
  }

  return {
    date: clean(match[0]),
    time: clean(match[1]),
    season: clean(match[2]),
    league: clean(match[3]),
    phase: clean(match[4]),
    teams: [team(teamLines[0], 'Local'), team(teamLines[1], 'Visita')],
    sets,
    players,
    scout,
    ...(lineups.some(Boolean) ? { lineups } : {}),
    ...(clean(match[11]).toUpperCase() === 'C' ? { cones: true } : {}),
  };
}

/** Recorre el scout y arma las acciones y los rallies. */
export function parseScout(scout: string[]): DvParsed {
  const actions: DvAction[] = [];
  const rallies: DvRally[] = [];
  let set = 1;
  let rally = 0;
  let serving: Side | null = null;
  let rotAtServe: [number, number] | null = null;
  const rot: [number, number] = [1, 1];

  for (const line of scout) {
    const code = line.split('>')[0];
    const end = /^\*\*(\d)set/i.exec(code);
    if (end) {
      set = Number(end[1]) + 1;
      serving = null;
      continue;
    }
    const side: Side | null = code[0] === '*' ? 0 : code[0] === 'a' ? 1 : null;
    if (side === null) continue;
    const rest = code.slice(1);

    const pt = /^p(\d+):(\d+)/.exec(rest);
    if (pt) {
      rallies.push({ set, serving, won: side, home: Number(pt[1]), vis: Number(pt[2]), rot: rotAtServe ?? [rot[0], rot[1]] });
      rally++;
      serving = null;
      rotAtServe = null;
      continue;
    }
    const z = /^z([1-6])/.exec(rest);
    if (z) {
      rot[side] = Number(z[1]);
      continue;
    }
    const m = /^(\d{2}|\$\$)([SREABDF])(.)(.)(.*)$/.exec(rest);
    if (!m || !EVS.has(m[4])) continue;
    const x = m[5];
    const ch = (i: number) => (x[i] && x[i] !== '~' ? x[i] : '');
    const zone = (i: number) => (/[1-9]/.test(x[i] ?? '') ? Number(x[i]) : null);
    const a: DvAction = {
      side,
      player: m[1] === '$$' ? null : Number(m[1]),
      skill: m[2] as Skill,
      type: m[3] === '~' ? '' : m[3],
      ev: m[4] as Ev,
      combo: x.slice(0, 2).replace(/~/g, ''),
      target: ch(2),
      sz: zone(3),
      ez: zone(4),
      esz: ch(5),
      sub: ch(6),
      blockers: ch(7),
      special: ch(8),
      set,
      rally,
    };
    if (a.skill === 'S' && serving === null) {
      serving = side;
      rotAtServe = [rot[0], rot[1]];
    }
    actions.push(a);
  }
  return { actions, rallies };
}

// ---------------- Estadísticas ----------------

export interface Line {
  tot: number;
  err: number;
  pts: number;
  pos: number;
  /** Ataques bloqueados / recepciones malas (/). */
  slash: number;
}
const line = (): Line => ({ tot: 0, err: 0, pts: 0, pos: 0, slash: 0 });

export interface PlayerStats {
  number: number | null;
  name: string;
  role: string;
  sets: number;
  serve: Line;
  rec: Line;
  att: Line;
  blk: Line;
  dig: Line;
  set: Line;
  points: number;
}

function add(l: Line, ev: Ev) {
  l.tot++;
  if (ev === '#') l.pts++;
  if (ev === '#' || ev === '+') l.pos++;
  if (ev === '=') l.err++;
  if (ev === '/') l.slash++;
}

function emptyStats(number: number | null, name: string, role = '', sets = 0): PlayerStats {
  return { number, name, role, sets, serve: line(), rec: line(), att: line(), blk: line(), dig: line(), set: line(), points: 0 };
}

export function playerStats(data: DvData, parsed: DvParsed, side: Side): { players: PlayerStats[]; team: PlayerStats } {
  const map = new Map<number, PlayerStats>();
  for (const p of data.players.filter((x) => x.side === side)) map.set(p.number, emptyStats(p.number, p.name, p.role, p.sets));
  const team = emptyStats(null, data.teams[side].name);
  for (const a of parsed.actions) {
    if (a.side !== side) continue;
    let st = a.player !== null ? map.get(a.player) : undefined;
    if (!st && a.player !== null) {
      st = emptyStats(a.player, `Jugador ${a.player} (no está en la planilla)`);
      map.set(a.player, st);
    }
    const key = { S: 'serve', R: 'rec', A: 'att', B: 'blk', D: 'dig', E: 'set', F: 'dig' } as const;
    for (const s of [st, team]) if (s) add(s[key[a.skill]], a.ev);
  }
  for (const s of [...map.values(), team]) s.points = s.att.pts + s.blk.pts + s.serve.pts;
  const players = [...map.values()]
    .filter((p) => p.sets > 0 || p.serve.tot + p.rec.tot + p.att.tot + p.blk.tot + p.dig.tot + p.set.tot > 0)
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
  return { players, team };
}

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : null);
/** Eficacia de ataque: (puntos − errores − bloqueados) / total. */
export const attEff = (l: Line) => pct(l.pts - l.err - l.slash, l.tot);
/** Recepción positiva: (# y +) / total. */
export const recPos = (l: Line) => pct(l.pos, l.tot);
/** Recepción perfecta: # / total. */
export const recPerf = (l: Line) => pct(l.pts, l.tot);

export interface TeamSummary {
  points: number;
  /** Puntos por errores del rival. */
  oppErrors: number;
  sideOut: { won: number; tot: number };
  breakPt: { won: number; tot: number };
  byRotation: { rot: number; soWon: number; soTot: number; bpWon: number; bpTot: number }[];
  bySet: { set: number; home: number; vis: number }[];
}

export function teamSummary(parsed: DvParsed, side: Side, stats: PlayerStats): TeamSummary {
  const other: Side = side === 0 ? 1 : 0;
  const r = parsed.rallies;
  const won = r.filter((x) => x.won === side).length;
  const so = r.filter((x) => x.serving === other);
  const bp = r.filter((x) => x.serving === side);
  const byRotation = [1, 2, 3, 4, 5, 6].map((rot) => {
    const s = so.filter((x) => x.rot[side] === rot);
    const b = bp.filter((x) => x.rot[side] === rot);
    return { rot, soWon: s.filter((x) => x.won === side).length, soTot: s.length, bpWon: b.filter((x) => x.won === side).length, bpTot: b.length };
  });
  const sets = [...new Set(r.map((x) => x.set))].sort();
  const bySet = sets.map((set) => {
    const last = r.filter((x) => x.set === set).pop()!;
    return { set, home: last.home, vis: last.vis };
  });
  return {
    points: won,
    oppErrors: Math.max(0, won - stats.points),
    sideOut: { won: so.filter((x) => x.won === side).length, tot: so.length },
    breakPt: { won: bp.filter((x) => x.won === side).length, tot: bp.length },
    byRotation,
    bySet,
  };
}

/** Ataques por zona de inicio. */
export function attackByZone(parsed: DvParsed, side: Side) {
  const out = new Map<number, Line>();
  for (const a of parsed.actions) {
    if (a.side !== side || a.skill !== 'A' || a.sz === null) continue;
    const l = out.get(a.sz) ?? line();
    add(l, a.ev);
    out.set(a.sz, l);
  }
  return out;
}

/** Ataques por combinación (X5, V5, PP…), de más a menos usados. */
export function attackByCombo(parsed: DvParsed, side: Side) {
  const out = new Map<string, Line>();
  for (const a of parsed.actions) {
    if (a.side !== side || a.skill !== 'A' || !a.combo) continue;
    const l = out.get(a.combo) ?? line();
    add(l, a.ev);
    out.set(a.combo, l);
  }
  return [...out.entries()].sort((a, b) => b[1].tot - a[1].tot);
}

/** Distribución de una acción por evaluación. */
export function evalDistribution(parsed: DvParsed, side: Side, skill: Skill) {
  const out: Record<Ev, number> = { '#': 0, '+': 0, '!': 0, '-': 0, '/': 0, '=': 0 };
  for (const a of parsed.actions) if (a.side === side && a.skill === skill) out[a.ev]++;
  return out;
}

/** Evolución del marcador en cada set (diferencia local − visita). */
export function scoreFlow(parsed: DvParsed) {
  const sets = new Map<number, { home: number; vis: number; won: Side }[]>();
  for (const r of parsed.rallies) sets.set(r.set, [...(sets.get(r.set) ?? []), { home: r.home, vis: r.vis, won: r.won }]);
  return [...sets.entries()].sort((a, b) => a[0] - b[0]);
}

/** Resultado en sets: del scout, o del resumen de sets del archivo si el scout no trae puntos. */
export function setsWon(data: DvData, parsed: DvParsed): [number, number] {
  let h = 0;
  let v = 0;
  const flows = scoreFlow(parsed);
  if (flows.length) {
    for (const [, flow] of flows) {
      const last = flow[flow.length - 1];
      if (last.home > last.vis) h++;
      else if (last.vis > last.home) v++;
    }
    return [h, v];
  }
  for (const s of data.sets) {
    const m = /^(\d+)-(\d+)$/.exec(s.final);
    if (m && +m[1] > +m[2]) h++;
    else if (m && +m[2] > +m[1]) v++;
  }
  return h + v ? [h, v] : [data.teams[0].sets, data.teams[1].sets];
}

export const EV_LABEL: Record<Ev, string> = {
  '#': 'Perfecto / punto',
  '+': 'Positivo',
  '!': 'Regular',
  '-': 'Negativo',
  '/': 'Malo / bloqueado',
  '=': 'Error',
};
