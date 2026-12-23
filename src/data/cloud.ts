// Backend en la nube con Firebase (Auth + Firestore). Se carga solo si hay configuración.
//
// Estructura en Firestore:
//   users/{uid}                     { teams: [teamId...] }
//   invites/{CODE}                  { teamId }
//   teams/{teamId}                  Team
//   teams/{teamId}/members/{uid}    Member + { code }
//   teams/{teamId}/{colección}/{id} jugadores, planes, sesiones, asistencia, ejercicios, semanas
//
// Firestore guarda una caché local persistente: la app funciona sin conexión y
// sincroniza sola al volver la señal.

import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
} from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  query,
  serverTimestamp,
  where,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
  type QuerySnapshot,
} from 'firebase/firestore';
import { AppError, type Account, type Backend, type PublicSurvey, type TeamInput, type Unsub } from './backend';
import { firebaseConfig } from './firebaseConfig';
import { COLLECTIONS, type CollectionMap, type CollectionName, type ID, type Member, type Team, type WellnessResponse } from './types';
import { inviteCode, uid } from '../lib/util';

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;

function init() {
  if (!app) {
    app = initializeApp(firebaseConfig as Record<string, string>);
    auth = getAuth(app);
    db = initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
    // Pruebas en el computador con el emulador de Firebase (VITE_FIREBASE_EMULATOR=1)
    if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATOR === '1') {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
    }
  }
  return { auth: auth!, db: db! };
}

// ---------------- Autenticación ----------------

function toAccount(u: { uid: string; email: string | null; displayName: string | null }): Account {
  return { uid: u.uid, email: u.email ?? undefined, name: u.displayName ?? undefined };
}

export function onAccount(cb: (acc: Account | null) => void): Unsub {
  return onAuthStateChanged(init().auth, (u) => cb(u ? toAccount(u) : null));
}

function authError(e: unknown): AppError {
  const code = (e as { code?: string })?.code || 'unknown';
  return new AppError(code.replace('auth/', 'auth.'));
}

export async function signIn(email: string, password: string) {
  try {
    await signInWithEmailAndPassword(init().auth, email.trim(), password);
  } catch (e) {
    throw authError(e);
  }
}

export async function signUp(name: string, email: string, password: string) {
  try {
    const cred = await createUserWithEmailAndPassword(init().auth, email.trim(), password);
    if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
  } catch (e) {
    throw authError(e);
  }
}

export async function resetPassword(email: string) {
  try {
    await sendPasswordResetEmail(init().auth, email.trim());
  } catch (e) {
    throw authError(e);
  }
}

export async function logOut() {
  await signOut(init().auth);
}

// ---------------- Backend ----------------

/**
 * onSnapshot con reintentos: si el servidor rechaza la lectura por permisos (puede pasar
 * unos segundos después de crear un club o de unirse), vuelve a intentar antes de avisar.
 */
function watchWithRetry<T>(
  target: Parameters<typeof onSnapshot>[0],
  next: (snap: T) => void,
  onFinalError: (e: Error) => void,
  tries = 4,
): Unsub {
  let closed = false;
  let unsub: Unsub = () => {};
  const start = (attempt: number) => {
    unsub = onSnapshot(
      target as never,
      (snap: unknown) => next(snap as T),
      (e: Error) => {
        if (closed) return;
        if ((e as { code?: string }).code === 'permission-denied' && attempt < tries) {
          setTimeout(() => !closed && start(attempt + 1), 1500 * 2 ** attempt);
          return;
        }
        onFinalError(e);
      },
    );
  };
  start(0);
  return () => {
    closed = true;
    unsub();
  };
}

const BATCH_LIMIT = 400;

export class CloudBackend implements Backend {
  readonly kind = 'cloud' as const;
  private db: Firestore;

  constructor(private account: Account) {
    this.db = init().db;
  }

  private teamRef(id: ID) {
    return doc(this.db, 'teams', id);
  }

  watchTeams(cb: (teams: Team[]) => void, onError?: (e: Error) => void): Unsub {
    const teamSubs = new Map<ID, Unsub>();
    const teams = new Map<ID, Team>();
    let ids: ID[] = [];
    let ready = false;
    const pending = new Set<ID>();

    const emit = () => {
      if (!ready || pending.size > 0) return;
      cb(ids.map((id) => teams.get(id)).filter((t): t is Team => Boolean(t)));
    };
    let closed = false;

    // Escucha un club. Si el servidor todavía no ve la membresía (por ejemplo, justo
    // después de crearlo o de unirse), reintenta: nunca se borra el club de la lista
    // por un error de permisos, que puede ser pasajero.
    const subscribe = (id: ID, attempt: number) => {
      const unsub = onSnapshot(
        this.teamRef(id),
        (tsnap) => {
          pending.delete(id);
          if (tsnap.exists()) teams.set(id, { ...(tsnap.data() as Team), id });
          else {
            teams.delete(id);
            // El club ya no existe en el servidor: lo quitamos de la lista del usuario.
            if (!tsnap.metadata.fromCache && !tsnap.metadata.hasPendingWrites) void this.forgetTeam(id);
          }
          emit();
        },
        () => {
          teamSubs.delete(id);
          if (!closed && attempt < 5 && ids.includes(id)) {
            setTimeout(() => {
              if (!closed && ids.includes(id) && !teamSubs.has(id)) subscribe(id, attempt + 1);
            }, 1500 * 2 ** attempt);
            return;
          }
          // Sin permiso de forma persistente (nos quitaron del club): solo se oculta.
          pending.delete(id);
          teams.delete(id);
          emit();
        },
      );
      teamSubs.set(id, unsub);
    };

    const userUnsub = onSnapshot(
      doc(this.db, 'users', this.account.uid),
      (snap) => {
        ids = ((snap.data()?.teams as ID[] | undefined) ?? []).filter((x) => typeof x === 'string');
        ready = true;
        for (const [id, unsub] of teamSubs) {
          if (!ids.includes(id)) {
            unsub();
            teamSubs.delete(id);
            teams.delete(id);
            pending.delete(id);
          }
        }
        for (const id of ids) {
          if (teamSubs.has(id)) continue;
          pending.add(id);
          subscribe(id, 0);
        }
        emit();
      },
      (e) => onError?.(e),
    );

    return () => {
      closed = true;
      userUnsub();
      teamSubs.forEach((u) => u());
    };
  }

  private async forgetTeam(id: ID) {
    try {
      await setDoc(doc(this.db, 'users', this.account.uid), { teams: arrayRemove(id) }, { merge: true });
    } catch {
      /* se reintentará en otra ocasión */
    }
  }

  private memberDoc(role: Member['role'], code: string) {
    return {
      uid: this.account.uid,
      name: this.account.name || this.account.email?.split('@')[0] || 'Entrenador/a',
      email: this.account.email ?? null,
      role,
      code,
      joinedAt: Date.now(),
    };
  }

  async createTeam(input: TeamInput): Promise<Team> {
    const now = Date.now();
    const code = inviteCode();
    const team: Team = {
      id: uid(),
      name: input.name,
      categories: input.categories,
      season: input.season,
      inviteCode: code,
      ownerUid: this.account.uid,
      createdAt: now,
      updatedAt: now,
    };
    const batch = writeBatch(this.db);
    batch.set(this.teamRef(team.id), team);
    batch.set(doc(this.db, 'teams', team.id, 'members', this.account.uid), this.memberDoc('owner', code));
    batch.set(doc(this.db, 'invites', code), { teamId: team.id });
    batch.set(doc(this.db, 'users', this.account.uid), { teams: arrayUnion(team.id) }, { merge: true });
    // Esperamos al servidor: así, cuando la app empieza a leer el club, la membresía ya existe.
    try {
      await batch.commit();
    } catch (e) {
      console.error('createTeam', e);
      throw new AppError((e as { code?: string })?.code === 'unavailable' ? 'offline' : 'team.create');
    }
    return team;
  }

  async updateTeam(id: ID, patch: Partial<Team>) {
    await setDoc(this.teamRef(id), { ...patch, updatedAt: Date.now() }, { merge: true });
  }

  async joinTeam(rawCode: string): Promise<ID> {
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.+)$/, '$1-$2');
    let snap;
    try {
      snap = await getDoc(doc(this.db, 'invites', code));
    } catch {
      throw new AppError('offline');
    }
    if (!snap.exists()) throw new AppError('invite.invalid');
    const teamId = snap.data().teamId as ID;
    try {
      await setDoc(doc(this.db, 'teams', teamId, 'members', this.account.uid), this.memberDoc('coach', code));
      await setDoc(doc(this.db, 'users', this.account.uid), { teams: arrayUnion(teamId) }, { merge: true });
    } catch {
      throw new AppError('invite.invalid');
    }
    return teamId;
  }

  async leaveTeam(teamId: ID) {
    await deleteDoc(doc(this.db, 'teams', teamId, 'members', this.account.uid));
    await this.forgetTeam(teamId);
  }

  async regenerateInvite(teamId: ID) {
    const snap = await getDoc(this.teamRef(teamId));
    const old = snap.data()?.inviteCode as string | undefined;
    const code = inviteCode();
    const batch = writeBatch(this.db);
    if (old) batch.delete(doc(this.db, 'invites', old));
    batch.set(doc(this.db, 'invites', code), { teamId });
    batch.set(this.teamRef(teamId), { inviteCode: code, updatedAt: Date.now() }, { merge: true });
    await batch.commit();
  }

  watchMembers(teamId: ID, cb: (members: Member[]) => void): Unsub {
    return watchWithRetry<QuerySnapshot>(
      collection(this.db, 'teams', teamId, 'members'),
      (snap) => cb(snap.docs.map((d) => d.data() as Member)),
      () => cb([]),
    );
  }

  async deleteTeam(teamId: ID) {
    const snap = await getDoc(this.teamRef(teamId));
    const team = snap.data() as Team | undefined;
    if (team && team.ownerUid !== this.account.uid) throw new AppError('team.notOwner');
    const refs = [];
    for (const coll of [...COLLECTIONS, 'members']) {
      const docs = await getDocs(collection(this.db, 'teams', teamId, coll));
      refs.push(...docs.docs.map((d) => d.ref));
    }
    for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
      const batch = writeBatch(this.db);
      refs.slice(i, i + BATCH_LIMIT).forEach((r) => batch.delete(r));
      await batch.commit();
    }
    const batch = writeBatch(this.db);
    if (team?.inviteCode) batch.delete(doc(this.db, 'invites', team.inviteCode));
    batch.delete(this.teamRef(teamId));
    await batch.commit();
    await this.forgetTeam(teamId);
  }

  watch<K extends CollectionName>(
    teamId: ID,
    coll: K,
    cb: (docs: CollectionMap[K][]) => void,
    onError?: (e: Error) => void,
    category?: string,
  ): Unsub {
    const ref = collection(this.db, 'teams', teamId, coll);
    return watchWithRetry<QuerySnapshot>(
      category === undefined ? ref : query(ref, where('category', '==', category)),
      (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as CollectionMap[K]), id: d.id }))),
      (e) => onError?.(e),
    );
  }

  async list<K extends CollectionName>(teamId: ID, coll: K): Promise<CollectionMap[K][]> {
    const snap = await getDocsFromServer(collection(this.db, 'teams', teamId, coll));
    return snap.docs.map((d) => ({ ...(d.data() as CollectionMap[K]), id: d.id }));
  }

  async put<K extends CollectionName>(teamId: ID, coll: K, data: CollectionMap[K]) {
    await setDoc(doc(this.db, 'teams', teamId, coll, data.id), data);
  }

  async putMany<K extends CollectionName>(teamId: ID, coll: K, docs: CollectionMap[K][]) {
    for (let i = 0; i < docs.length; i += BATCH_LIMIT) {
      const batch = writeBatch(this.db);
      for (const d of docs.slice(i, i + BATCH_LIMIT)) batch.set(doc(this.db, 'teams', teamId, coll, d.id), d);
      await batch.commit();
    }
  }

  async remove<K extends CollectionName>(teamId: ID, coll: K, id: ID) {
    await deleteDoc(doc(this.db, 'teams', teamId, coll, id));
  }

  // ---- Entrenadores del club ----

  async updateMember(teamId: ID, memberUid: string, patch: Partial<Pick<Member, 'role' | 'categories' | 'name' | 'editors'>>) {
    await setDoc(doc(this.db, 'teams', teamId, 'members', memberUid), patch, { merge: true });
  }

  async removeMember(teamId: ID, memberUid: string) {
    await deleteDoc(doc(this.db, 'teams', teamId, 'members', memberUid));
  }

  // ---- Wellness ----

  async publishSurvey(token: string, data: PublicSurvey) {
    await setDoc(doc(this.db, 'wellness', token), { ...data, updatedAt: Date.now() });
  }

  async maskSurvey(token: string) {
    const ref = doc(this.db, 'wellness', token);
    if ((await getDoc(ref)).data()?.players) await updateDoc(ref, { roster: {}, players: deleteField() });
  }

  async setSurveyOpen(token: string, open: boolean, roster: Record<ID, string>) {
    // updateDoc reemplaza la lista completa (setDoc con merge la mezclaría con la anterior)
    await updateDoc(doc(this.db, 'wellness', token), { open, roster: open ? roster : {}, updatedAt: Date.now() });
  }

  async deleteSurvey(token: string) {
    const resp = await getDocs(collection(this.db, 'wellness', token, 'responses'));
    const batch = writeBatch(this.db);
    resp.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(this.db, 'wellness', token));
    await batch.commit();
  }

  watchResponses(token: string, cb: (list: WellnessResponse[]) => void, onError?: (e: Error) => void): Unsub {
    return onSnapshot(
      collection(this.db, 'wellness', token, 'responses'),
      (snap) =>
        cb(
          snap.docs.map((d) => {
            const v = d.data();
            const at = v.at as { toMillis?: () => number } | number | undefined;
            return {
              id: d.id,
              playerId: String(v.playerId ?? d.id),
              name: String(v.name ?? ''),
              answers: (v.answers ?? {}) as WellnessResponse['answers'],
              comment: typeof v.comment === 'string' ? v.comment : undefined,
              at: typeof at === 'number' ? at : (at?.toMillis?.() ?? Date.now()),
            };
          }),
        ),
      (e) => onError?.(e),
    );
  }
}

// ---------------- Página pública de la encuesta (sin cuenta) ----------------

export async function getPublicSurvey(token: string): Promise<PublicSurvey | null> {
  const snap = await getDoc(doc(init().db, 'wellness', token));
  if (!snap.exists()) return null;
  const v = snap.data();
  return { ...v, roster: v.roster ?? {} } as PublicSurvey;
}

/** Envía la respuesta de una jugadora. Devuelve 'ok' o 'repetida' si ya había respondido. */
export async function submitWellness(
  token: string,
  r: { playerId: string; name: string; answers: WellnessResponse['answers']; comment?: string },
): Promise<'ok' | 'repetida' | 'cerrada'> {
  const ref = doc(init().db, 'wellness', token, 'responses', r.playerId);
  try {
    await setDoc(ref, {
      playerId: r.playerId,
      name: r.name,
      answers: r.answers,
      ...(r.comment ? { comment: r.comment } : {}),
      at: serverTimestamp(),
    });
    return 'ok';
  } catch (e) {
    if ((e as { code?: string })?.code === 'permission-denied') {
      const s = await getPublicSurvey(token).catch(() => null);
      return s && !s.open ? 'cerrada' : 'repetida';
    }
    throw e;
  }
}
