import { lazy, Suspense, useCallback, useEffect } from 'react';
import { AppProvider, TeamProvider, useApp } from './data/store';
import { FeedbackProvider, useFeedback } from './components/feedback';
import { Shell } from './components/Shell';
import { Spinner } from './components/ui';
import { LogoFull } from './components/Logo';
import { I18nProvider, useI18n, type TKey } from './lib/i18n';
import { useRoute } from './lib/router';
import { useTheme } from './lib/hooks';
import { AppError } from './data/backend';
import { AuthScreen } from './screens/Auth';
import { TeamSetup } from './screens/TeamSetup';
import { Home } from './screens/Home';
import { NotFound } from './screens/NotFound';
import { HomeFrame } from './screens/HomeFrame';
import { ErrorBoundary } from './components/ErrorBoundary';

// Pantallas menos frecuentes: se cargan bajo demanda
const PlanEditor = lazy(() => import('./screens/plan/Editor').then((m) => ({ default: m.PlanEditor })));
const AttendanceOverview = lazy(() => import('./screens/Attendance').then((m) => ({ default: m.AttendanceOverview })));
const Roster = lazy(() => import('./screens/Roster').then((m) => ({ default: m.Roster })));
const PlayerDetail = lazy(() => import('./screens/PlayerDetail').then((m) => ({ default: m.PlayerDetail })));
const LibraryScreen = lazy(() => import('./screens/library/Library').then((m) => ({ default: m.LibraryScreen })));
const CalendarScreen = lazy(() => import('./screens/Calendar').then((m) => ({ default: m.CalendarScreen })));
const WellnessScreen = lazy(() => import('./screens/wellness/Wellness').then((m) => ({ default: m.WellnessScreen })));
const AnalysisScreen = lazy(() => import('./screens/Analysis').then((m) => ({ default: m.AnalysisScreen })));
const StatsScreen = lazy(() => import('./screens/stats/Stats').then((m) => ({ default: m.StatsScreen })));
const MatchesScreen = lazy(() => import('./screens/matches/Matches').then((m) => ({ default: m.MatchesScreen })));
const MatchPlan = lazy(() => import('./screens/matches/MatchPlan').then((m) => ({ default: m.MatchPlan })));
const MatchReport = lazy(() => import('./screens/stats/MatchReport').then((m) => ({ default: m.MatchReport })));
const TrashScreen = lazy(() => import('./screens/Trash').then((m) => ({ default: m.TrashScreen })));
const SettingsScreen = lazy(() => import('./screens/Settings').then((m) => ({ default: m.SettingsScreen })));
const ScheduleScreen = lazy(() => import('./screens/Schedule').then((m) => ({ default: m.ScheduleScreen })));
const PublicSurveyPage = lazy(() => import('./screens/wellness/PublicForm').then((m) => ({ default: m.PublicSurveyPage })));

export default function App() {
  useTheme();
  const route = useRoute();
  // La encuesta de wellness se abre sin cuenta ni club.
  if (route[0] === 'encuesta' && route[1])
    return (
      <Suspense fallback={<Splash />}>
        <PublicSurveyPage token={route[1]} />
      </Suspense>
    );
  return (
    <I18nProvider>
      <FeedbackProvider>
        <AppProvider>
          <UpdatePrompt />
          <Root route={route} />
        </AppProvider>
      </FeedbackProvider>
    </I18nProvider>
  );
}

function Splash() {
  return (
    <div className="splash">
      <LogoFull width={150} />
      <Spinner label="Cargando…" />
    </div>
  );
}

/** Traduce errores de almacenamiento/red a un mensaje para la persona. */
export function useErrorToast() {
  const { t } = useI18n();
  const { toast } = useFeedback();
  return useCallback(
    (e: unknown) => {
      console.error(e);
      const code = e instanceof AppError ? e.code : (e as { code?: string })?.code;
      const key = code === 'permission-denied' ? 'error.permission' : code === 'unavailable' ? 'error.offline' : 'error.generic';
      toast(t(key as TKey), 'error');
    },
    [t, toast],
  );
}

function Root({ route }: { route: string[] }) {
  const app = useApp();
  const onError = useErrorToast();
  const { t } = useI18n();

  if (app.status === 'loading') return <Splash />;
  if (app.status === 'error')
    return (
      <div className="splash">
        <LogoFull width={150} />
        <p>{t('error.start')}</p>
        <small className="muted">{app.error}</small>
      </div>
    );
  if (app.status === 'auth') return <AuthScreen />;
  if (!app.backend || !app.teamsLoaded) return <Splash />;

  const team = app.teams.find((x) => x.id === app.teamId);
  if (!team || route[0] === 'equipos') return <TeamSetup canCancel={Boolean(team)} />;

  return (
    <TeamProvider key={team.id} team={team} backend={app.backend} account={app.account} onError={onError}>
      <Shell route={route}>
        <ErrorBoundary resetKey={route.join('/')}>
          <Suspense fallback={<Spinner />}>
            <Screen route={route} />
          </Suspense>
        </ErrorBoundary>
      </Shell>
    </TeamProvider>
  );
}

function Screen({ route }: { route: string[] }) {
  const [section, param] = route;
  switch (section ?? '') {
    case '':
    case 'carpetas':
    case 'mes':
      return <Home route={route} />;
    case 'p':
      return param ? <PlanEditor id={param} tab={route[2]} /> : <NotFound />;
    case 'biblioteca':
      return <LibraryScreen />;
    case 'calendario':
      return <CalendarScreen />;
    case 'wellness':
      return <WellnessScreen token={param} />;
    case 'analisis':
      return <AnalysisScreen />;
    case 'partidos':
      if (param === 'plan' && route[2]) return <MatchPlan id={route[2]} tab={route[3]} />;
      return param ? <NotFound /> : <MatchesScreen />;
    case 'estadistica':
      return param ? <MatchReport id={param} /> : <StatsScreen />;
    case 'papelera':
      return <TrashScreen />;
    case 'asistencia':
      return (
        <HomeFrame section="asistencia">
          <AttendanceOverview />
        </HomeFrame>
      );
    case 'plantel':
      return (
        <HomeFrame section="plantel">
          <Roster />
        </HomeFrame>
      );
    case 'jugador':
      return param ? <PlayerDetail id={param} /> : <NotFound />;
    case 'ajustes':
      return param === 'horario' ? <ScheduleScreen /> : <SettingsScreen />;
    default:
      return <NotFound />;
  }
}

/** Aviso cuando hay una versión nueva de la app (service worker). */
function UpdatePrompt() {
  const { t } = useI18n();
  const { toast } = useFeedback();
  useEffect(() => {
    if (import.meta.env.DEV) return;
    let cancelled = false;
    import('virtual:pwa-register').then(({ registerSW }) => {
      if (cancelled) return;
      const update = registerSW({
        onNeedRefresh() {
          toast(t('pwa.update'), 'info', { label: t('pwa.reload'), run: () => void update(true) });
        },
        onOfflineReady() {
          toast(t('pwa.offlineReady'), 'success');
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [t, toast]);
  return null;
}
