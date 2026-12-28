import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Account, Backend } from './backend';
import { isDemo, markDemo } from './demoFlag';
import { cloudAvailable } from './firebaseConfig';
import { requestPersistentStorage } from './idb';
import { LocalBackend } from './local';
import { DEFAULT_CATEGORIES, svIsOpen } from './club';
import { todayISO } from '../lib/util';
import {
  BY_CATEGORY,
  COLLECTIONS,
  type CollectionMap,
  type CollectionName,
  type ID,
  type Member,
  type PlanDoc,
  type Role,
  type Team,
} from './types';

// ---------------------------------------------------------------------------
// Estado global de la app: modo (local/nube), cuenta, clubes y club actual.
// ---------------------------------------------------------------------------

type Status = 'loading' | 'auth' | 'ready' | 'error';

interface AppCtx {
  status: Status;
  error?: string;
  cloudAvailable: boolean;
  backend: Backend | null;
  account: Account | null;
  teams: Team[];
  teamsLoaded: boolean;
  teamId: ID | null;
  selectTeam(id: ID | null): void;
  switchToCloud(): void;
  /** Se está mirando el club ficticio del «Acceso de prueba». */
  demo: boolean;
  startDemo(): void;
  signOut(): Promise<void>;
  persisted: boolean;
}

const AppContext = createContext<AppCtx | null>(null);

const MODE_KEY = 'mv.mode';
let localPromise: Promise<LocalBackend> | null = null;
export function getLocalBackend() {
  localPromise ??= LocalBackend.open();
  return localPromise;
}

/** Completa datos que faltan en clubes creados con versiones anteriores. */
function normTeam(t: Team): Team {
  return { ...t, categories: Array.isArray(t.categories) && t.categories.length ? t.categories : DEFAULT_CATEGORIES };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string>();
  const [backend, setBackend] = useState<Backend | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamsLoaded, setTeamsLoaded] = useState(false);
  const [teamId, setTeamId] = useState<ID | null>(null);
  const [persisted, setPersisted] = useState(false);
  const [mode, setMode] = useState<'local' | 'cloud' | 'demo'>(() =>
    isDemo() ? 'demo' : cloudAvailable && localStorage.getItem(MODE_KEY) !== 'local' ? 'cloud' : 'local',
  );

  // Arranque según el modo
  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;
    setStatus('loading');
    setBackend(null);
    setTeams([]);
    setTeamsLoaded(false);

    if (mode === 'demo') {
      import('./demo')
        .then(async ({ openDemo, demoAccount }) => {
          const b = await openDemo();
          if (cancelled) return;
          setAccount(demoAccount);
          setBackend(b);
          setStatus('ready');
        })
        .catch((e) => {
          markDemo(false);
          setError(String(e));
          setStatus('error');
        });
    } else if (mode === 'local') {
      getLocalBackend()
        .then((b) => {
          if (cancelled) return;
          // «Sin cuenta» ya no se ofrece: solo sigue ahí quien guardó algo
          if (cloudAvailable && !b.hasContent()) {
            localStorage.removeItem(MODE_KEY);
            return setMode('cloud');
          }
          setAccount(null);
          setBackend(b);
          setStatus('ready');
        })
        .catch((e) => {
          setError(String(e));
          setStatus('error');
        });
    } else {
      import('./cloud')
        .then(({ onAccount, CloudBackend }) => {
          if (cancelled) return;
          unsub = onAccount((acc) => {
            setAccount(acc);
            if (acc) {
              setBackend(new CloudBackend(acc));
              setStatus('ready');
            } else {
              setBackend(null);
              setStatus('auth');
            }
          });
        })
        .catch((e) => {
          setError(String(e));
          setStatus('error');
        });
    }
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [mode]);

  useEffect(() => {
    requestPersistentStorage().then(setPersisted);
  }, []);

  // Lista de clubes
  useEffect(() => {
    if (!backend) return;
    const key = `mv.team.${backend.kind}`;
    return backend.watchTeams((list) => {
      const sorted = [...list].map(normTeam).sort((a, b) => a.createdAt - b.createdAt);
      setTeams(sorted);
      setTeamsLoaded(true);
      setTeamId((current) => {
        const wanted = current ?? localStorage.getItem(key);
        if (wanted && sorted.some((t) => t.id === wanted)) return wanted;
        return sorted[0]?.id ?? null;
      });
    });
  }, [backend]);

  const selectTeam = useCallback(
    (id: ID | null) => {
      setTeamId(id);
      if (backend) {
        const key = `mv.team.${backend.kind}`;
        if (id) localStorage.setItem(key, id);
        else localStorage.removeItem(key);
      }
    },
    [backend],
  );

  const value: AppCtx = {
    status,
    error,
    cloudAvailable,
    backend,
    account,
    teams,
    teamsLoaded,
    teamId,
    selectTeam,
    persisted,
    demo: mode === 'demo',
    startDemo: () => {
      markDemo(true);
      setTeamId(null);
      setMode('demo');
    },
    switchToCloud: () => {
      localStorage.setItem(MODE_KEY, 'cloud');
      setTeamId(null);
      setMode('cloud');
    },
    signOut: async () => {
      if (mode === 'demo') {
        const { closeDemo } = await import('./demo');
        setTeamId(null);
        await closeDemo();
        window.location.hash = '#/';
        return setMode(cloudAvailable ? 'cloud' : 'local');
      }
      const { logOut } = await import('./cloud');
      setTeamId(null);
      await logOut();
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppCtx {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp fuera de AppProvider');
  return ctx;
}

// ---------------------------------------------------------------------------
// "Mis datos": nombre del entrenador y días habituales de entrenamiento.
// ---------------------------------------------------------------------------

export interface MyData {
  name: string;
  /** Días de entrenamiento (0 = lunes). null = mostrar los 7. */
  days: number[] | null;
}

function meKey(account: Account | null) {
  return `mv.me.${account?.uid ?? 'local'}`;
}

export function readMe(account: Account | null): MyData {
  try {
    const v = JSON.parse(localStorage.getItem(meKey(account)) || 'null') as Partial<MyData> | null;
    return {
      name: typeof v?.name === 'string' ? v.name : (account?.name ?? ''),
      days: Array.isArray(v?.days) && v.days.length ? v.days.filter((d) => d >= 0 && d <= 6) : null,
    };
  } catch {
    return { name: account?.name ?? '', days: null };
  }
}

// ---------------------------------------------------------------------------
// Datos del club actual. Las colecciones por categoría se filtran por la
// categoría activa; la biblioteca y el calendario son de todo el club.
// ---------------------------------------------------------------------------

type TeamCollections = { [K in CollectionName]: CollectionMap[K][] };

interface TeamCtx extends TeamCollections {
  team: Team;
  loaded: boolean;
  members: Member[];
  /** Mi rol en el club ('owner' en modo local). */
  role: Role;
  /** Ve todas las categorías (supervisor y kinesiólogo). */
  staff: boolean;
  /** Revisa y aprueba planificaciones. */
  supervisor: boolean;
  /** La planificación está a mi cargo. En modo local todo es propio. */
  isMine(p: PlanDoc): boolean;
  /** Nadie del club está a cargo de la planificación. */
  isOrphan(p: PlanDoc): boolean;
  /** Es mía, su entrenador me autorizó, o no tiene a nadie a cargo y soy supervisor. */
  canEdit(p: PlanDoc): boolean;
  /** Eliminar o restaurar: solo quien está a cargo. */
  canRemove(p: PlanDoc): boolean;
  /** Lo que espera algo de mí: por revisar (supervisor) o con cambios pedidos (mis planificaciones). */
  pending: PlanDoc[];
  /** Categorías en las que puedo trabajar. */
  myCats: string[];
  category: string;
  setCategory(c: string): void;
  me: MyData;
  setMe(d: MyData): void;
  save<K extends CollectionName>(coll: K, doc: CollectionMap[K]): void;
  saveMany<K extends CollectionName>(coll: K, docs: CollectionMap[K][]): void;
  remove<K extends CollectionName>(coll: K, id: ID): void;
}

const TeamContext = createContext<TeamCtx | null>(null);

const empty = (): TeamCollections => ({ players: [], docs: [], attendance: [], exercises: [], events: [], surveys: [], matches: [] });

export function TeamProvider({
  team,
  backend,
  account,
  onError,
  children,
}: {
  team: Team;
  backend: Backend;
  account: Account | null;
  onError: (e: unknown) => void;
  children: ReactNode;
}) {
  const [data, setData] = useState<TeamCollections>(empty);
  const [loadedSet, setLoadedSet] = useState<Set<CollectionName>>(new Set());
  const [members, setMembers] = useState<Member[] | null>(backend.watchMembers ? null : []);
  const [me, setMeState] = useState<MyData>(() => readMe(account));
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const catKey = `mv.cat.${team.id}`;
  const [category, setCategoryState] = useState<string>(() => localStorage.getItem(catKey) ?? '');

  useEffect(() => {
    if (!backend.watchMembers) return;
    setMembers(null);
    return backend.watchMembers(team.id, setMembers);
  }, [backend, team.id]);

  const mine = members?.find((m) => m.uid === account?.uid);
  const role: Role = backend.kind === 'local' ? 'owner' : (mine?.role ?? (team.ownerUid && team.ownerUid === account?.uid ? 'owner' : 'coach'));
  const supervisor = role === 'owner' || role === 'admin';
  const staff = supervisor || role === 'kine';
  // Las mismas reglas están en firestore.rules, que es donde se hacen cumplir.
  const perms = useMemo(() => {
    const local = backend.kind === 'local';
    const uid = account?.uid ?? '';
    const isMine = (p: PlanDoc) => local || (Boolean(uid) && p.createdBy === uid);
    const isOrphan = (p: PlanDoc) => !local && members !== null && !members.some((m) => m.uid === p.createdBy);
    const canRemove = (p: PlanDoc) => isMine(p) || (supervisor && isOrphan(p));
    const canEdit = (p: PlanDoc) => canRemove(p) || Boolean(members?.find((m) => m.uid === p.createdBy)?.editors?.includes(uid));
    return { isMine, isOrphan, canRemove, canEdit };
  }, [backend.kind, account?.uid, members, supervisor]);
  const myCats = useMemo(
    () => (staff ? team.categories : team.categories.filter((c) => mine?.categories?.includes(c))),
    [staff, team.categories, mine?.categories],
  );

  // Categoría activa válida
  const membersReady = members !== null;
  useEffect(() => {
    if (!membersReady) return;
    if (!myCats.includes(category)) {
      const next = myCats[0] ?? '';
      setCategoryState(next);
      if (next) localStorage.setItem(catKey, next);
    }
  }, [membersReady, myCats, category, catKey]);

  const setCategory = useCallback(
    (c: string) => {
      setCategoryState(c);
      localStorage.setItem(catKey, c);
    },
    [catKey],
  );

  // Colecciones del club
  useEffect(() => {
    setData((prev) => ({ ...prev, exercises: [], events: [] }));
    const unsubs = COLLECTIONS.filter((c) => !BY_CATEGORY.includes(c)).map((coll) =>
      backend.watch(
        team.id,
        coll,
        (docs) => {
          setData((prev) => ({ ...prev, [coll]: docs }));
          setLoadedSet((prev) => (prev.has(coll) ? prev : new Set(prev).add(coll)));
        },
        (e) => onErrorRef.current(e),
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [backend, team.id]);

  // Revisión: se mira todo el club, no solo la categoría elegida
  const [review, setReview] = useState<PlanDoc[]>([]);
  useEffect(() => {
    setReview([]);
    return backend.watchStatus?.(team.id, ['enviada', 'en_revision', 'requiere_modificaciones'], setReview);
  }, [backend, team.id]);
  const uidMe = account?.uid;
  const pending = useMemo(
    () =>
      review
        .filter((p) => !p.trash && !p.tpl && (p.status === 'requiere_modificaciones' ? p.createdBy === uidMe : supervisor))
        .sort((a, b) => a.updatedAt - b.updatedAt),
    [review, supervisor, uidMe],
  );

  // Encuestas de todo el club: a las de versiones anteriores se les quitan los nombres, y las de
  // días que ya pasaron se cierran (el link deja de recibir respuestas y de mostrar el plantel)
  useEffect(() => {
    if (!backend.maskSurvey) return;
    const today = todayISO();
    const tried = new Set<ID>();
    return backend.watch(
      team.id,
      'surveys',
      (list) => {
        for (const s of list) {
          const expired = s.open && !svIsOpen(s, today);
          if ((s.masked && !expired) || tried.has(s.id)) continue;
          tried.add(s.id);
          (s.masked ? Promise.resolve() : backend.maskSurvey!(s.id))
            .then(() => (expired ? backend.setSurveyOpen?.(s.id, false, {}) : undefined))
            .then(() => backend.put(team.id, 'surveys', { ...s, masked: true, open: s.open && !expired }))
            .catch(() => {
              /* sin conexión: se intenta de nuevo la próxima vez que se abra la app */
            });
        }
      },
      () => {},
    );
  }, [backend, team.id]);

  // Colecciones de la categoría activa
  useEffect(() => {
    setData((prev) => ({ ...prev, players: [], docs: [], attendance: [], surveys: [], matches: [] }));
    setLoadedSet((prev) => new Set([...prev].filter((c) => !BY_CATEGORY.includes(c))));
    if (!category) {
      setLoadedSet((prev) => new Set([...prev, ...BY_CATEGORY]));
      return;
    }
    const unsubs = BY_CATEGORY.map((coll) =>
      backend.watch(
        team.id,
        coll,
        (docs) => {
          setData((prev) => ({ ...prev, [coll]: docs }));
          setLoadedSet((prev) => (prev.has(coll) ? prev : new Set(prev).add(coll)));
        },
        (e) => onErrorRef.current(e),
        category,
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [backend, team.id, category]);

  const save = useCallback(
    <K extends CollectionName>(coll: K, doc: CollectionMap[K]) => {
      backend.put(team.id, coll, { ...doc, updatedAt: Date.now() }).catch((e) => onErrorRef.current(e));
    },
    [backend, team.id],
  );
  const saveMany = useCallback(
    <K extends CollectionName>(coll: K, docs: CollectionMap[K][]) => {
      const now = Date.now();
      backend
        .putMany(
          team.id,
          coll,
          docs.map((d) => ({ ...d, updatedAt: now })),
        )
        .catch((e) => onErrorRef.current(e));
    },
    [backend, team.id],
  );
  const remove = useCallback(
    <K extends CollectionName>(coll: K, id: ID) => {
      backend.remove(team.id, coll, id).catch((e) => onErrorRef.current(e));
    },
    [backend, team.id],
  );
  const setMe = useCallback(
    (d: MyData) => {
      localStorage.setItem(meKey(account), JSON.stringify(d));
      setMeState(d);
    },
    [account],
  );

  const value = useMemo<TeamCtx>(
    () => ({
      ...data,
      team,
      members: members ?? [],
      role,
      staff,
      supervisor,
      ...perms,
      pending,
      myCats,
      category,
      setCategory,
      me,
      setMe,
      loaded: loadedSet.size === COLLECTIONS.length && membersReady,
      save,
      saveMany,
      remove,
    }),
    [data, team, members, role, staff, supervisor, perms, pending, myCats, category, setCategory, me, setMe, loadedSet, membersReady, save, saveMany, remove],
  );

  return <TeamContext.Provider value={value}>{children}</TeamContext.Provider>;
}

export function useTeam(): TeamCtx {
  const ctx = useContext(TeamContext);
  if (!ctx) throw new Error('useTeam fuera de TeamProvider');
  return ctx;
}
