import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { useApp, useTeam } from '../../data/store';
import type { PlanDoc } from '../../data/types';
import { Button } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { shareSurvey, useCreateSurvey } from './api';
import { SurveyResults } from './Results';

/** Wellness de una sesión: crear el link antes de entrenar y ver quién respondió. */
export function SessionWellness({ session }: { session: PlanDoc }) {
  const { backend } = useApp();
  const { surveys, players, category } = useTeam();
  const { toast } = useFeedback();
  const create = useCreateSurvey();
  const [busy, setBusy] = useState(false);
  const survey = [...surveys].sort((a, b) => b.createdAt - a.createdAt).find((s) => s.sessionId === session.id);

  if (backend?.kind !== 'cloud')
    return (
      <div className="dcard well">
        <h3>Wellness antes del entrenamiento</h3>
        <p className="dmeta">Los links de wellness necesitan una cuenta. Inicia sesión desde Ajustes para enviarlos a las jugadoras.</p>
      </div>
    );

  if (!survey)
    return (
      <div className="dcard well">
        <h3>Wellness antes del entrenamiento</h3>
        <p className="dmeta">
          Crea el link de esta sesión y compártelo por WhatsApp. Cada jugadora elige su nombre de la lista del plantel y responde 6 preguntas (sueño,
          fatiga, estrés, dolor muscular, recuperación y ganas de entrenar). No necesita cuenta.
        </p>
        <div className="dbtns">
          <Button
            variant="accent"
            icon={Link2}
            disabled={busy || !players.some((p) => p.active)}
            onClick={async () => {
              setBusy(true);
              try {
                const s = await create({ title: `Wellness · ${session.name}`, date: session.date, sessionId: session.id, kinds: ['wellness'] });
                toast('Link de wellness creado', 'success');
                shareSurvey(s, category);
              } catch {
                toast('No se pudo crear el link. Revisa tu conexión.', 'error');
              } finally {
                setBusy(false);
              }
            }}
          >
            Crear link de wellness
          </Button>
          {!players.some((p) => p.active) && <span className="hint">Primero carga el plantel de la categoría.</span>}
        </div>
      </div>
    );

  return <SurveyResults survey={survey} compact />;
}
