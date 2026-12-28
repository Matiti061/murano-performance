// Contenido del «Acceso de prueba»: un club ficticio con un poco de cada sección, con fechas
// alrededor de hoy. Los nombres son inventados y van sin apellido.

import { addDaysD, blankDoc, blankEvent, blankExercise, dayMins, emptyEval, fitsCategory, isoDate, LIB_BASE, newDoc, objectivesFor, weekInfo } from './club';
import type { DvData } from './dvw';
import { applySuggestions, blankAttacker, newMatchPlan, setRival } from './gameplan';
import { surveyRoster } from './surveyNames';
import type { Attendance, AttendanceRecord, ClubEvent, ClubSchedule, Exercise, Match, Member, PlanDoc, Player, Position, Survey, Team, WellnessResponse } from './types';
import type { PublicSurvey } from './backend';

export const DEMO_UID = 'demo';
const TEAM_ID = 'demo';
const MAIN = 'U14 G1 Damas';
const OTHER = 'U16 G1 Damas';
const COACH = 'Entrenador de prueba';
const PLACE = 'Cancha 1';
/** Lunes, miércoles y viernes. */
const DAYS = [0, 2, 4];

/** Azar siempre igual: el club de prueba se ve parecido cada vez. */
function dice(seed: number) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return { rnd, pick: <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)] };
}

const player = (category: string, i: number, name: string, position: Position): Player => ({
  id: `${category === MAIN ? 'j' : 'k'}${i + 1}`,
  category,
  name,
  number: i + 1,
  position,
  active: true,
  updatedAt: Date.now(),
});
const SQUAD: [string, Position][] = [
  ['Antonia', 'S'],
  ['Catalina', 'OH'],
  ['Daniela', 'MB'],
  ['Emilia', 'OPP'],
  ['Francisca', 'OH'],
  ['Gabriela', 'MB'],
  ['Isidora', 'L'],
  ['Javiera', 'S'],
  ['Josefa', 'OH'],
  ['Martina', 'MB'],
  ['Renata', 'OPP'],
  ['Sofía', 'OH'],
];
const SQUAD2: [string, Position][] = [
  ['Amanda', 'S'],
  ['Belén', 'OH'],
  ['Constanza', 'MB'],
  ['Fernanda', 'OPP'],
  ['Ignacia', 'OH'],
  ['Laura', 'MB'],
  ['Paz', 'L'],
];

const byFund = (cat: string, fund: string) => LIB_BASE.filter((x) => x.fundamento === fund && fitsCategory(x.cats, cat) && x.drawing?.shapes.length);

/** Escribe un ejercicio de la biblioteca en un bloque, igual que «Desde biblioteca». */
function put(p: PlanDoc, block: string, x: Exercise | undefined, min: number) {
  if (!x) return;
  p.cells[`${block}|t`] = [x.name, x.desc, x.cues && `Consignas: ${x.cues}`, x.volume && `Volumen: ${x.volume}`].filter(Boolean).join('\n');
  p.cells[`${block}|m`] = String(min);
  if (x.drawing) p.draw[block] = structuredClone(x.drawing);
}

const THEMES = [
  ['Recepción', 'Armado'],
  ['Saque', 'Defensa'],
  ['Ataque', 'Bloqueo'],
] as const;

function session(docs: PlanDoc[], cat: string, date: Date, n: number, sched: ClubSchedule, coach = COACH, by = DEMO_UID): PlanDoc {
  const w = weekInfo(date);
  const p = newDoc(docs, 'session', cat, w.ym, w.n, w.weekday, coach, sched);
  const [a, b] = THEMES[n % THEMES.length];
  const at = (fund: string, k: number) => {
    const l = byFund(cat, fund);
    return l[k % Math.max(1, l.length)];
  };
  put(p, 'act', at('Activación', n), 12);
  put(p, 'sin1', at(a, n), 20);
  put(p, 'sin2', at(b, n + 1), 18);
  put(p, 'alta', at('Ejercicios globales', n), 20);
  p.cells['conp|t'] = '6 vs 6 a 15 puntos, partiendo siempre de recepción.\nConsignas: hablar antes de cada saque';
  p.cells['conp|m'] = '15';
  p.cells['kest|m'] = '5';
  p.rows = { s_a: ['act', 'sin1', 'sin2'], s_b: ['alta', 'conp'] };
  if (!p.tStart) Object.assign(p, { tStart: '18:00', tEnd: '19:30' });
  return { ...p, id: `s-${cat === MAIN ? 'a' : 'b'}-${isoDate(date)}`, place: p.place || PLACE, createdBy: by, updatedAt: date.getTime() };
}

function month(ym: string, cat: string, coach = COACH, by = DEMO_UID): PlanDoc {
  const p = newDoc([], 'month', cat, ym, 0, -1, coach);
  const first = (g: 'tec' | 'tac') => objectivesFor(cat, g).flatMap(([, l]) => l.slice(0, 1));
  p.obj = { tec: first('tec').slice(0, 3), tac: first('tac').slice(0, 2), text: 'Llegar al campeonato con un sistema de recepción estable.' };
  const weeks: Record<string, string[]> = {
    saque: ['Flotante de pie, regular', 'Flotante a zonas 1 y 5', 'Saque con objetivo', 'Saque bajo presión', 'Repaso'],
    recepcion: ['Plataforma quieta', 'Recepción en W', 'Recepción en W con saque flotante', 'Recepción y salida al ataque', 'Repaso'],
    ataque: ['Carrera de 3 pasos', 'Pelota alta a zona 4', 'Dirección: paralela y diagonal', 'Ataque contra bloqueo', 'Juego'],
    g_recepcion: ['Tres receptoras', 'Tres receptoras', 'Ajustes de zona 6', 'Sistema completo', ''],
    fisica: ['Fuerza general', 'Fuerza general', 'Saltos, poco volumen', 'Velocidad', 'Descarga'],
  };
  for (const [row, texts] of Object.entries(weeks)) texts.forEach((t, i) => t && (p.cells[`${row}_${i}`] = t));
  p.rows = { tec: ['saque', 'recepcion', 'ataque'], tac: ['g_recepcion'] };
  return { ...p, id: `m-${cat === MAIN ? 'a' : 'b'}-${ym}`, createdBy: by, status: 'aprobada' };
}

function attendance(p: PlanDoc, squad: Player[], seed: number): Attendance {
  const { rnd } = dice(seed);
  const records: Record<string, AttendanceRecord> = {};
  for (const x of squad) {
    const r = rnd();
    const status = r < 0.82 ? 'P' : r < 0.88 ? 'L' : r < 0.95 ? 'A' : r < 0.98 ? 'E' : 'I';
    records[x.id] = { status, ...(status === 'P' || status === 'L' ? { rpe: 5 + Math.floor(rnd() * 4) } : {}) };
  }
  return { id: p.id, sessionId: p.id, category: p.category, date: p.date, minutes: dayMins(p.cells).total, records, updatedAt: Date.now() };
}

const CALM = { horas: 4, calidad: 4, cansancio: 3, dolor: 1, estres: 3, animo: 4, molestia: 1, preparado: 4 };
function answers(squad: Player[], seed: number, at: number): WellnessResponse[] {
  const { rnd } = dice(seed);
  return squad.map((x, i) => {
    const a: WellnessResponse['answers'] = { ...CALM, horas: 3 + Math.floor(rnd() * 3), calidad: 3 + Math.floor(rnd() * 3), animo: 3 + Math.floor(rnd() * 3) };
    let comment: string | undefined;
    // Dos casos para mostrar cómo se ven las alertas
    if (i === 1) {
      Object.assign(a, { horas: 1, calidad: 2, cansancio: 1, preparado: 2 });
      comment = 'Tuve pruebas toda la semana.';
    }
    if (i === 4) Object.assign(a, { dolor: 3, molestia: 3, zona: 'Rodilla derecha' });
    return { id: x.id, playerId: x.id, name: x.name, answers: a, comment, at: at + i * 60000 };
  });
}

/** Un partido scouteado inventado, con los mismos códigos que un archivo de DataVolley. */
function match(date: Date, squad: Player[]): Match {
  const { rnd, pick } = dice(7);
  const p2 = (n: number) => String(n).padStart(2, '0');
  // El primero de cada lista arma; el séptimo es líbero
  const home = [1, 2, 3, 4, 5, 6, 7];
  const vis = [5, 9, 11, 2, 14, 8, 6];
  const finals: [number, number][] = [
    [25, 20],
    [23, 25],
    [25, 18],
    [25, 22],
  ];
  const scout: string[] = [];
  const sets: DvData['sets'] = [];
  const rot = [1, 1];
  let server = 0;
  finals.forEach(([th, tv], s) => {
    const score = [0, 0];
    const partial: string[] = [];
    scout.push(`*z${rot[0]}`, `az${rot[1]}`);
    while (score[0] < th || score[1] < tv) {
      const [needH, needV] = [th - score[0], tv - score[1]];
      const win = !needH ? 1 : !needV ? 0 : rnd() < needH / (needH + needV) ? 0 : 1;
      const T = (x: number) => (x ? 'a' : '*');
      const R = (x: number) => (x ? vis : home);
      const srv = server;
      const rcv = 1 - srv;
      const back = () => pick(['1', '5', '6']);
      const receiver = () => p2(pick([R(rcv)[1], R(rcv)[4], R(rcv)[6]]));
      const who = p2(pick(R(srv).slice(0, 6)));
      const luck = rnd();
      if (win === srv && luck < 0.12) scout.push(`${T(srv)}${who}SM#~~~${back()}${back()}`, `${T(rcv)}${receiver()}RM=~~~${back()}${back()}`);
      else if (win === rcv && luck < 0.1) scout.push(`${T(srv)}${who}SM=~~~${back()}`);
      else {
        scout.push(`${T(srv)}${who}S${pick(['M', 'Q'])}${pick(['+', '-', '!'])}~~~${back()}${back()}`);
        scout.push(`${T(rcv)}${receiver()}RM${pick(['#', '+', '+', '!', '-'])}~~~${back()}${back()}`);
        scout.push(`${T(rcv)}${p2(R(rcv)[0])}EH${pick(['#', '+'])}`);
        const combo = pick(['X5', 'V5', 'X1', 'X6', 'PP']);
        const zone = { X5: 4, V5: 4, X1: 3, X6: 2, PP: 8 }[combo as 'X5'];
        const hitter = p2(pick(R(rcv).slice(1, 6)));
        if (win === rcv) scout.push(`${T(rcv)}${hitter}A${combo === 'X1' ? 'Q' : 'H'}#${combo}~${zone}${pick(['1', '5', '6', '7'])}`);
        else if (rnd() < 0.35) scout.push(`${T(rcv)}${hitter}AH/${combo}~${zone}${pick(['2', '3', '4'])}`, `${T(srv)}${p2(pick(R(srv).slice(1, 6)))}BH#`);
        else if (rnd() < 0.45) scout.push(`${T(rcv)}${hitter}AH=${combo}~${zone}${back()}`);
        else scout.push(`${T(rcv)}${hitter}AH-${combo}~${zone}6`, `${T(srv)}${p2(pick(R(srv)))}DH+`, `${T(srv)}${p2(R(srv)[0])}EH+`, `${T(srv)}${p2(pick(R(srv).slice(1, 6)))}AH#X5~4${back()}`);
      }
      score[win]++;
      if ([8, 16, 21].includes(Math.max(...score)) && partial.length < 3 && score[win] === [8, 16, 21][partial.length]) partial.push(score.join('-'));
      scout.push(`${T(win)}p${p2(score[0])}:${p2(score[1])}`);
      if (win !== srv) {
        rot[win] = rot[win] === 1 ? 6 : rot[win] - 1;
        scout.push(`${T(win)}z${rot[win]}`);
        server = win;
      }
    }
    sets.push({ partial, final: `${th}-${tv}`, minutes: 22 + s });
    scout.push(`**${s + 1}set`);
  });
  const iso = isoDate(date);
  const [y, m, d] = iso.split('-');
  return {
    id: 'demo-partido',
    category: MAIN,
    file: 'partido-de-ejemplo.dvw',
    date: iso,
    ours: 'home',
    createdAt: date.getTime(),
    createdBy: DEMO_UID,
    updatedAt: date.getTime(),
    dv: {
      date: `${d}/${m}/${y}`,
      time: '11.00',
      season: y,
      league: 'Liga de ejemplo',
      phase: 'Fase regular',
      teams: [
        { name: 'Club de prueba', coach: COACH, sets: 3 },
        { name: 'Club Rival', coach: '', sets: 1 },
      ],
      sets,
      players: [
        ...home.map((n, i) => ({ side: 0 as const, number: n, name: squad[n - 1].name, role: ['5', '2', '4', '3', '2', '4', '1'][i], libero: i === 6, sets: 4 })),
        ...vis.map((n, i) => ({ side: 1 as const, number: n, name: `Jugadora ${n}`, role: ['5', '2', '4', '3', '2', '4', '1'][i], libero: i === 6, sets: 4 })),
      ],
      scout,
    },
  };
}

export interface DemoContent {
  team: Team;
  members: Member[];
  players: Player[];
  docs: PlanDoc[];
  attendance: Attendance[];
  exercises: Exercise[];
  events: ClubEvent[];
  surveys: { survey: Survey; open: PublicSurvey; responses: WellnessResponse[] }[];
  matches: Match[];
}

export function demoContent(): DemoContent {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const iso = isoDate(today);
  const wd = (d: Date) => (d.getDay() + 6) % 7;
  const schedule: ClubSchedule = {
    name: 'Horario de ejemplo',
    from: '',
    to: '',
    slots: [
      ...DAYS.map((day) => ({ cat: MAIN, day, from: '18:00', to: '19:30', place: PLACE })),
      ...[1, 3].map((day) => ({ cat: OTHER, day, from: '19:00', to: '20:30', place: 'Cancha 2' })),
    ],
  };
  const team: Team = { id: TEAM_ID, name: 'Club de prueba', categories: [MAIN, OTHER], season: String(today.getFullYear()), schedule, ownerUid: DEMO_UID, createdAt: Date.now(), updatedAt: Date.now() };
  const members: Member[] = [
    { uid: DEMO_UID, name: COACH, role: 'owner', joinedAt: 1 },
    { uid: 'demo-camila', name: 'Camila (ejemplo)', role: 'coach', categories: [OTHER], joinedAt: 2 },
    { uid: 'demo-kine', name: 'Pablo (ejemplo)', role: 'kine', joinedAt: 3 },
  ];
  const squad = SQUAD.map(([n, pos], i) => player(MAIN, i, n, pos));
  const squad2 = SQUAD2.map(([n, pos], i) => player(OTHER, i, n, pos));

  // Sesiones: tres semanas hacia atrás, hoy (aunque no toque entrenar) y la semana que viene
  const dates = Array.from({ length: 29 }, (_, i) => addDaysD(today, i - 21)).filter((d) => DAYS.includes(wd(d)) || isoDate(d) === iso);
  const months = [...new Set([...dates, today].map((d) => weekInfo(d).ym))];
  const docs: PlanDoc[] = months.map((ym) => month(ym, MAIN));
  const att: Attendance[] = [];
  const surveys: DemoContent['surveys'] = [];
  const survey = (p: PlanDoc, open: boolean, responses: WellnessResponse[]) => {
    const s: Survey = { id: `w-${p.date}`, category: p.category, title: `Wellness · ${p.name}`, date: p.date, sessionId: p.id, kinds: ['club'], open, masked: true, createdAt: new Date(`${p.date}T09:00`).getTime(), createdBy: DEMO_UID, updatedAt: Date.now() };
    const roster = open ? surveyRoster(squad) : {};
    surveys.push({ survey: s, open: { teamId: TEAM_ID, teamName: team.name, category: s.category, title: s.title, date: s.date, kinds: s.kinds, open, roster }, responses });
  };
  dates.forEach((d, i) => {
    let p = session(docs, MAIN, d, i, schedule);
    if (p.date < iso) {
      const { pick, rnd } = dice(100 + i);
      p = {
        ...p,
        status: 'ejecutada',
        eval: { ...emptyEval(), done: true, at: d.getTime(), cum: pick(['1', '2', '2', '3'] as const), real: 80 + Math.floor(rnd() * 4) * 5, pos: 'Buena actitud y mucha comunicación.', next: 'Partir con más repeticiones de recepción.' },
      };
      att.push(attendance(p, squad, 200 + i));
      if (p.date >= isoDate(addDaysD(today, -8))) survey(p, false, answers(squad.slice(0, 11), 300 + i, new Date(`${p.date}T15:00`).getTime()));
    }
    if (p.date === iso) survey(p, true, answers(squad.slice(0, 8), 400, today.getTime() + 9 * 36e5));
    docs.push(p);
  });

  // La otra categoría la lleva otra entrenadora: hay una sesión esperando revisión
  const tomorrow = addDaysD(today, 1);
  docs.push(month(weekInfo(tomorrow).ym, OTHER, 'Camila (ejemplo)', 'demo-camila'));
  docs.push({ ...session(docs, OTHER, tomorrow, 4, schedule, 'Camila (ejemplo)', 'demo-camila'), status: 'enviada', updatedAt: Date.now() });

  // Una plantilla y algo en la papelera, para que se vea cómo funcionan
  const model = docs.find((p) => p.kind === 'session' && p.category === MAIN)!;
  docs.push({ ...structuredClone(model), id: 'demo-plantilla', name: 'Plantilla · Recepción y armado', tpl: true, month: '', week: 0, day: -1, date: '', status: 'borrador', eval: undefined, comments: [] });
  docs.push({ ...blankDoc('session', MAIN), ...structuredClone(model), id: 'demo-papelera', name: 'Sesión descartada', status: 'borrador', eval: undefined, trash: Date.now() });

  // Partido del próximo sábado, con su plan de juego y su evento
  const saturday = addDaysD(today, ((5 - wd(today) + 7) % 7) + (wd(today) === 5 ? 7 : 0));
  const ev = (id: string, d: Date, x: Partial<ClubEvent>): ClubEvent => ({ ...blankEvent(isoDate(d), MAIN), id, ownerUid: DEMO_UID, updatedAt: Date.now(), ...x });
  const events = [
    ev('demo-amistoso', saturday, { title: 'Amistoso con Club Rival', type: 'amistoso', time: '11:00', timeEnd: '13:00', place: 'Gimnasio de ejemplo' }),
    ev('demo-campeonato', addDaysD(saturday, 14), { title: 'Campeonato de ejemplo', type: 'campeonato', endDate: isoDate(addDaysD(saturday, 15)), place: 'Gimnasio de ejemplo' }),
    ev('demo-reunion', addDaysD(today, 3), { title: 'Reunión técnica', type: 'reunion', category: '', time: '20:30' }),
  ];
  const plan = newMatchPlan(MAIN, { rival: 'Club Rival', date: isoDate(saturday), time: '11:00', place: 'Gimnasio de ejemplo', event: 'Amistoso', eventId: 'demo-amistoso' });
  const gp = applySuggestions(setRival(plan.gp!, { rv: ['5', '9', '11', '2', '14', '8'], libero: '6' }));
  docs.push({
    ...plan,
    id: 'demo-plan',
    coach: COACH,
    createdBy: DEMO_UID,
    gp: {
      ...gp,
      six: [squad[0].id, squad[1].id, squad[2].id, squad[3].id, squad[4].id, squad[5].id],
      text: {
        identidad: 'Paciencia: defender y volver a armar.',
        saque: 'Sin errores en los primeros 8 puntos. Buscar zona 5.',
        sideout: 'Con buen pase, primero el centro.',
        defensa: 'Doble bloqueo a la número 9.',
        rival: 'La 9 ataca casi siempre en diagonal.',
        punto20: 'Saque seguro y pelota alta a zona 4.',
      },
      setter: { bad: 'Arma a zona 4', second: 'Repite a la misma', late: 'Busca a la 9' },
      att: [{ ...blankAttacker(), num: '9', zone: '4', style: 'Diagonal larga', block: 'Cerrar la diagonal', defense: 'Zona 5 profunda', targets: [{ x: 2.2, y: 14.5, k: 'main' }, { x: 7.6, y: 12.5, k: 'some' }] }],
    },
  });

  const own = (id: string, x: Partial<Exercise>): Exercise => ({ ...blankExercise(COACH), id, ownerUid: DEMO_UID, updatedAt: Date.now(), cats: MAIN, ...x });
  const sample = byFund(MAIN, 'Recepción')[0];
  const exercises = [
    own('demo-ej', { name: 'Recepción con dos colores', fundamento: 'Recepción', level: 'Intermedio', minutes: 12, objective: 'Decidir rápido a quién le toca.', desc: 'El entrenador saca y dice un color. Solo recibe quien tiene ese peto; las demás se mueven a cubrir.', cues: 'Mirar el balón antes de moverse', drawing: sample?.drawing ? structuredClone(sample.drawing) : undefined }),
  ];

  return { team, members, players: [...squad, ...squad2], docs, attendance: att, exercises, events, surveys, matches: [match(addDaysD(today, -9), squad)] };
}
