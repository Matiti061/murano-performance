import type { CollectionMap, CollectionName, ID, Member, PlanDoc, PlanStatus, Survey, Team, WellnessResponse } from './types';

export type Unsub = () => void;

export interface TeamInput {
  name: string;
  categories: string[];
  season?: string;
}

/** Datos públicos de una encuesta de wellness (los que ve la jugadora). */
export interface PublicSurvey {
  teamId: ID;
  teamName: string;
  category: string;
  title: string;
  date: string;
  kinds: Survey['kinds'];
  open: boolean;
  /** Reabierta después de su fecha: ya no se cierra sola. */
  late?: boolean;
  /** id del jugador → nombre. Vacío si no hay plantel o la encuesta está cerrada: el link es público. */
  roster: Record<ID, string>;
}

/**
 * Contrato común para el almacenamiento. Hay dos implementaciones:
 * - LocalBackend: IndexedDB en el dispositivo, sin cuenta.
 * - CloudBackend: Firestore (Firebase), compartido entre entrenadores, con caché offline.
 * Toda lectura es reactiva (watch*), y las escrituras se reflejan al instante en los watchers.
 */
export interface Backend {
  readonly kind: 'local' | 'cloud';

  watchTeams(cb: (teams: Team[]) => void, onError?: (e: Error) => void): Unsub;
  /** Solo sin cuenta: en la nube el club es uno solo. */
  createTeam(input: TeamInput): Promise<Team>;
  updateTeam(id: ID, patch: Partial<Pick<Team, 'name' | 'categories' | 'season' | 'schedule'>>): Promise<void>;
  /** Borra el club y todos sus datos. Solo sin cuenta. */
  deleteTeam(id: ID): Promise<void>;

  /** Observa una colección; con `category` solo trae los documentos de esa categoría. */
  watch<K extends CollectionName>(
    teamId: ID,
    coll: K,
    cb: (docs: CollectionMap[K][]) => void,
    onError?: (e: Error) => void,
    category?: string,
  ): Unsub;
  put<K extends CollectionName>(teamId: ID, coll: K, doc: CollectionMap[K]): Promise<void>;
  putMany<K extends CollectionName>(teamId: ID, coll: K, docs: CollectionMap[K][]): Promise<void>;
  remove<K extends CollectionName>(teamId: ID, coll: K, id: ID): Promise<void>;

  // Solo nube
  /** Observa las planificaciones de todo el club que están en alguno de estos estados de revisión. */
  watchStatus?(teamId: ID, status: PlanStatus[], cb: (docs: PlanDoc[]) => void): Unsub;
  /** Lee una colección completa desde el servidor, sin usar la copia guardada en el dispositivo. Falla sin conexión. */
  list?<K extends CollectionName>(teamId: ID, coll: K): Promise<CollectionMap[K][]>;
  joinTeam?(code: string): Promise<ID>;
  leaveTeam?(teamId: ID): Promise<void>;
  regenerateInvite?(teamId: ID): Promise<void>;
  watchMembers?(teamId: ID, cb: (members: Member[]) => void): Unsub;
  updateMember?(teamId: ID, uid: string, patch: Partial<Pick<Member, 'role' | 'categories' | 'name' | 'editors'>>): Promise<void>;
  removeMember?(teamId: ID, uid: string): Promise<void>;
  /** Publica (o actualiza) los datos públicos de una encuesta. */
  publishSurvey?(token: string, data: PublicSurvey): Promise<void>;
  /** Quita la lista de nombres de una encuesta publicada con una versión anterior. */
  maskSurvey?(token: string): Promise<void>;
  /** Abre o cierra. Al cerrar se quita el plantel del link; al abrir se vuelve a publicar. */
  setSurveyOpen?(token: string, open: boolean, roster: Record<ID, string>, late?: boolean): Promise<void>;
  deleteSurvey?(token: string): Promise<void>;
  watchResponses?(token: string, cb: (list: WellnessResponse[]) => void, onError?: (e: Error) => void): Unsub;
}

export interface Account {
  uid: string;
  email?: string;
  name?: string;
}

export class AppError extends Error {
  constructor(
    public code: string,
    message?: string,
  ) {
    super(message || code);
  }
}
