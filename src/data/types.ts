// Modelo de datos de la app. Todo documento tiene `id` y `updatedAt` (ms).
//
// Un "club" (Team) agrupa a sus entrenadores y tiene varias categorías
// (U14 G1 Damas, U16 Varones…). Las planificaciones, el plantel, la asistencia
// y las encuestas de wellness pertenecen a una categoría; la biblioteca de
// ejercicios y el calendario son del club.

export type ID = string;

export interface BaseDoc {
  id: ID;
  updatedAt: number;
}

export interface Team extends BaseDoc {
  name: string;
  /** Categorías del club, en orden. */
  categories: string[];
  season?: string;
  /** Solo en la nube: código para que otros entrenadores se unan. */
  inviteCode?: string;
  ownerUid?: string;
  /** Horario fijo de entrenamientos. */
  schedule?: ClubSchedule;
  createdAt: number;
  /** Compatibilidad con versiones anteriores. */
  category?: string;
}

/** Un entrenamiento fijo de la semana. */
export interface TrainSlot {
  cat: string;
  /** 0 = lunes … 6 = domingo. */
  day: number;
  /** Horas HH:MM (`to` puede ir vacía). */
  from: string;
  to: string;
  /** Cancha o lugar. */
  place: string;
}

export interface ClubSchedule {
  name: string;
  /** Fechas en que rige, YYYY-MM-DD ('' = sin límite). */
  from: string;
  to: string;
  slots: TrainSlot[];
}

export type Role = 'owner' | 'admin' | 'coach' | 'kine';

export interface Member {
  uid: string;
  name: string;
  email?: string;
  role: Role;
  /** Categorías asignadas (el supervisor ve todas). */
  categories?: string[];
  /** Entrenadores (uid) autorizados por este miembro a editar sus planificaciones. */
  editors?: string[];
  joinedAt: number;
}

export type Position = 'S' | 'OH' | 'MB' | 'OPP' | 'L' | 'DS' | 'NA';

export interface Player extends BaseDoc {
  category: string;
  name: string;
  number?: number;
  position: Position;
  active: boolean;
  birthYear?: number;
  notes?: string;
}

// ---- Planificaciones (anual, mensual, semanal y sesión) ----

/** 'match' es el plan de juego de un partido: comparte permisos y papelera con las planificaciones. */
export type DocKind = 'year' | 'month' | 'week' | 'session' | 'match';

export type PlanStatus = 'borrador' | 'enviada' | 'en_revision' | 'requiere_modificaciones' | 'aprobada' | 'ejecutada';

export interface Objectives {
  tec: string[];
  tac: string[];
  text: string;
}

/** Evaluación posterior a la sesión. */
export interface SessionEval {
  done: boolean;
  at?: number;
  /** Cumplimiento del objetivo: 0 no · 1 parcial · 2 casi todo · 3 total. */
  cum: '' | '0' | '1' | '2' | '3';
  /** Duración real en minutos. */
  real?: number;
  present?: number;
  /** RPE de la sesión 0-10. */
  rpe?: number;
  pos: string;
  mej: string;
  ok: string;
  mod: string;
  next: string;
}

export interface PlanComment {
  id: ID;
  at: number;
  by: string;
  text: string;
  /** Cambio de estado asociado, si lo hubo. */
  status?: PlanStatus;
}

export interface PlanDoc extends BaseDoc {
  kind: DocKind;
  category: string;
  name: string;
  coach: string;
  season: string;
  /** YYYY (planes anuales). */
  year: string;
  /** YYYY-MM ('' en planes anuales). */
  month: string;
  /** Semana del mes 1-6 (0 si no corresponde). */
  week: number;
  /** Día 0 = lunes … 6 = domingo (-1 si no corresponde). */
  day: number;
  /** Fecha de la sesión YYYY-MM-DD. */
  date: string;
  tStart: string;
  tEnd: string;
  /** Cancha o lugar de la sesión. */
  place?: string;
  /** Celdas de texto: mensual `fila_semana`, semanal `fila_día`, sesión `fila|m` y `fila|t` (desde el 2.º ejercicio de un bloque, `fila~2|t`), anual `fila_mes`. */
  cells: Record<string, string>;
  /** Filas opcionales que se agregaron: 'tec', 'tac', 's_a', 's_b', 's_c'. */
  rows: Record<string, string[]>;
  /** Dibujos por fila (sesión). */
  draw: Record<string, Drawing>;
  obj: Objectives;
  /** Objetivos por mes (solo plan anual, 12 elementos). */
  annualObj?: { tec: string[]; tac: string[] }[];
  status: PlanStatus;
  comments?: PlanComment[];
  eval?: SessionEval;
  /** 0 o fecha (ms) en que se envió a la papelera. */
  trash: number;
  /** Es plantilla (no aparece en la galería). */
  tpl?: boolean;
  /** Entrenador a cargo: el único que la edita, salvo que autorice a otros. */
  createdBy?: string;
  /** Solo en los planes de juego. */
  gp?: GamePlan;
}

// ---- Plan de juego ----

/** Apartados de la ficha, en el orden en que se conversan con el equipo. */
export type GpKey = 'identidad' | 'saque' | 'sideout' | 'defensa' | 'contra' | 'rival' | 'cambios' | 'punto20';
export type GpMark = 'si' | 'medio' | 'no';
export type GpZone = '4' | '3' | '2' | '1' | '6' | '5';

/** Qué hacer cuando el armador rival está en una zona. */
export interface GpRotation {
  /** Delanteros escritos a mano (solo si el rival no juega 5-1). */
  front: string;
  serve: string;
  /** Si no se puede con el primero. */
  alt: string;
  avoid: string;
  block: string;
  /** Por dónde arma más. */
  sets: string[];
  note: string;
}

export interface GpPoint {
  x: number;
  y: number;
}
export interface GpTarget extends GpPoint {
  /** 'main' lo más seguido · 'some' a veces. */
  k: 'main' | 'some';
}

export interface GpAttacker {
  id: ID;
  num: string;
  zone: GpZone;
  targets: GpTarget[];
  /** Defensores propios que se movieron de su lugar habitual. */
  def?: { z1: GpPoint; z5: GpPoint; z6: GpPoint };
  style: string;
  block: string;
  defense: string;
  watch: string;
}

/** Al rival se lo identifica solo por número de camiseta. */
export interface GamePlan {
  rival: string;
  place: string;
  /** Campeonato o tipo de partido. */
  event: string;
  text: Partial<Record<GpKey, string>>;
  /** Titulares propios, de zona 1 a zona 6. */
  six: ID[];
  /** El rival juega con un solo armador (5-1): la app ubica a sus seis. */
  auto: boolean;
  /** Números del rival por zona cuando su armador está en zona 1. */
  rv: string[];
  /** Con su armador en zona 1, en zona 2 va el central (lo habitual es el punta). */
  cp?: boolean;
  libero: string;
  rot: Record<string, GpRotation>;
  setter: { bad: string; second: string; late: string };
  att: GpAttacker[];
  /** Evento del calendario del que salió. */
  eventId?: ID;
  /** Estadística (.dvw) del mismo partido. */
  matchId?: ID;
  ev: { marks: Partial<Record<GpKey, GpMark>>; result: string; good: string; train: string };
}

// ---- Asistencia ----

export type AttendanceStatus = 'P' | 'L' | 'A' | 'E' | 'I';
// P presente · L llegó tarde · A ausente · E ausencia justificada · I lesionado/a (presente sin entrenar)

export interface AttendanceRecord {
  status: AttendanceStatus;
  /** Esfuerzo percibido 1-10 (opcional) */
  rpe?: number;
  note?: string;
}

/** Un documento de asistencia por sesión (id = id de la sesión). */
export interface Attendance extends BaseDoc {
  category: string;
  sessionId: ID;
  date: string;
  /** Minutos de la sesión (para calcular la carga sRPE). */
  minutes?: number;
  records: Record<ID, AttendanceRecord>;
}

// ---- Biblioteca de ejercicios (del club) ----

export interface Exercise extends BaseDoc {
  name: string;
  fundamento: string;
  objective: string;
  desc: string;
  /** Categorías recomendadas, separadas por coma ('' = todas). */
  cats: string;
  level: string;
  players: string;
  materials: string;
  minutes?: number;
  volume: string;
  intensity: string;
  variants: string;
  progressions: string;
  cues: string;
  author: string;
  link: string;
  drawing?: Drawing;
  ownerUid?: string;
  /** Ejercicio base del club (incluido en la app, no editable). */
  base?: boolean;
}

// ---- Calendario (del club) ----

export type EventType = 'entrenamiento' | 'campeonato' | 'amistoso' | 'concentracion' | 'evaluacion' | 'reunion' | 'clinica' | 'club';

export interface ClubEvent extends BaseDoc {
  title: string;
  type: EventType;
  /** '' = todo el club */
  category: string;
  date: string;
  /** Último día, si dura varios días. */
  endDate: string;
  time: string;
  timeEnd: string;
  place: string;
  notes: string;
  /** Planificación enlazada. */
  planId?: ID;
  ownerUid?: string;
}

// ---- Wellness (encuestas por link) ----

/** 'club' = formulario de wellness del club; 'wellness' = preguntas anteriores (solo encuestas ya enviadas). */
export type WellnessKind = 'club' | 'wellness' | 'auto' | 'opinion';

/** Metadatos de una encuesta (id = token del link). */
export interface Survey extends BaseDoc {
  category: string;
  title: string;
  date: string;
  sessionId?: ID;
  kinds: WellnessKind[];
  open: boolean;
  createdAt: number;
  createdBy?: string;
  /** Reabierta después de su fecha: ya no se cierra sola. */
  late?: boolean;
  /** Usa el formato actual (a las encuestas antiguas se les quita la lista de nombres). */
  masked?: boolean;
}

export interface WellnessResponse {
  id: ID;
  playerId: ID;
  name: string;
  /** Id de la pregunta → posición de la alternativa, valor de la escala o texto escrito. */
  answers: Record<string, number | string>;
  comment?: string;
  at: number;
}

// ---- Estadística (partidos importados de DataVolley) ----

/** Partido importado desde un archivo .dvw. */
export interface Match extends BaseDoc {
  category: string;
  /** Nombre del archivo original. */
  file: string;
  /** Fecha del partido YYYY-MM-DD (si se pudo leer). */
  date: string;
  /** Cuál de los dos equipos es el del club ('' = no se indicó). */
  ours: '' | 'home' | 'visiting';
  /** Datos del .dvw (equipos, sets, jugadores y códigos del scout). */
  dv: import('./dvw').DvData;
  createdAt: number;
  createdBy?: string;
}

// ---- Pizarra ----

export type CourtView = 'full' | 'half';

export type Shape =
  /** En la pizarra digital: `z` zona actual, `z0` zona de partida y `set` si arma. */
  | { t: 'player'; id: ID; x: number; y: number; team: 'A' | 'B'; label: string; z?: number; z0?: number; set?: boolean }
  | { t: 'ball'; id: ID; x: number; y: number }
  | { t: 'cone'; id: ID; x: number; y: number }
  /** Con `qx` y `qy` (punto de control) la flecha es curva. */
  | { t: 'arrow'; id: ID; x1: number; y1: number; x2: number; y2: number; qx?: number; qy?: number; kind: 'move' | 'ball' }
  | { t: 'pen'; id: ID; pts: number[]; color: string }
  | { t: 'text'; id: ID; x: number; y: number; text: string; color: string };

export interface Drawing {
  view: CourtView;
  shapes: Shape[];
}

// ---- Colecciones por club ----

export interface CollectionMap {
  players: Player;
  docs: PlanDoc;
  attendance: Attendance;
  exercises: Exercise;
  events: ClubEvent;
  surveys: Survey;
  matches: Match;
}

export type CollectionName = keyof CollectionMap;

export const COLLECTIONS: CollectionName[] = ['players', 'docs', 'attendance', 'exercises', 'events', 'surveys', 'matches'];

/** Colecciones que se filtran por la categoría activa. */
export const BY_CATEGORY: CollectionName[] = ['players', 'docs', 'attendance', 'surveys', 'matches'];

export interface TeamBackup {
  app: 'murano-voley';
  version: 2;
  exportedAt: number;
  team: Pick<Team, 'name' | 'season' | 'categories' | 'schedule'>;
  data: { [K in CollectionName]: CollectionMap[K][] };
}
