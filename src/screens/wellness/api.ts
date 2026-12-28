import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp, useTeam } from '../../data/store';
import { matchResponses, surveyRoster } from '../../data/surveyNames';
import type { Survey, WellnessKind, WellnessResponse } from '../../data/types';
import { isDemo } from '../../data/demoFlag';
import { navigate } from '../../lib/router';
import { withSignal } from '../../lib/signal';
import { uid } from '../../lib/util';

/** Link público de la encuesta (lo que se comparte por WhatsApp). */
export function surveyUrl(token: string) {
  return `${location.origin}${location.pathname}#/encuesta/${token}`;
}

/** Respuestas de una encuesta, en vivo. */
export function useResponses(token: string | undefined) {
  const { backend } = useApp();
  const { players } = useTeam();
  const [state, setState] = useState<{ list: WellnessResponse[] | null; error: boolean }>({ list: null, error: false });
  useEffect(() => {
    if (!token || !backend?.watchResponses) {
      setState({ list: token ? [] : null, error: false });
      return;
    }
    setState({ list: null, error: false });
    return backend.watchResponses(
      token,
      (list) => setState({ list: [...list].sort((a, b) => a.at - b.at), error: false }),
      () => setState({ list: [], error: true }),
    );
  }, [token, backend]);
  return useMemo(() => ({ ...state, list: state.list && matchResponses(state.list, players) }), [state, players]);
}

/** Crear una encuesta: se guarda en el club y se publica el link. */
export function useCreateSurvey() {
  const { backend, account } = useApp();
  const { team, category, players, save } = useTeam();
  return useCallback(
    async (opts: { title: string; date: string; kinds: WellnessKind[]; sessionId?: string }): Promise<Survey> => {
      if (!backend?.publishSurvey) throw new Error('local');
      const token = uid(20);
      const now = Date.now();
      const s: Survey = {
        id: token,
        category,
        title: opts.title,
        date: opts.date,
        sessionId: opts.sessionId,
        kinds: opts.kinds,
        open: true,
        createdAt: now,
        createdBy: account?.uid,
        masked: true,
        updatedAt: now,
      };
      const data = {
        teamId: team.id,
        teamName: team.name,
        category,
        title: opts.title,
        date: opts.date,
        kinds: opts.kinds,
        open: true,
        roster: surveyRoster(players.filter((p) => p.active)),
      };
      // Si se avisó que no se pudo y el link igual se publica después, se borra
      await withSignal(
        () => backend.publishSurvey!(token, data),
        () => void backend.deleteSurvey?.(token).catch(() => {}),
      );
      save('surveys', s);
      return s;
    },
    [backend, account?.uid, team.id, team.name, category, players, save],
  );
}

/** Compartir por WhatsApp. En el acceso de prueba el link no sale del dispositivo: se abre como la vería una jugadora. */
export function shareSurvey(s: Pick<Survey, 'title' | 'id'>, category: string) {
  if (isDemo()) return navigate(`encuesta/${s.id}`);
  const text = `${s.title} · ${category}\nResponde antes del entrenamiento (1 minuto):\n${surveyUrl(s.id)}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}
