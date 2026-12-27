import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { useApp, useTeam } from '../../data/store';
import type { PlanDoc } from '../../data/types';
import { Button } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { shareSurvey, useCreateSurvey } from './api';
import { SurveyResults } from './Results';
import { playerWords } from '../../data/club';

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
        <p className="dmeta">Los links de wellness necesitan una cuenta. Inicia sesión desde Ajustes para enviarlos al equipo.</p>
      </div>
    );

  if (!survey)
    return (
      <div className="dcard well">
        <h3>Wellness antes del entrenamiento</h3>
        <p className="dmeta">
          Crea el link de esta sesión y compártelo por WhatsApp. Cada {playerWords(category).one} escribe su nombre, o lo elige si está en el plantel, y responde el wellness del
          club (sueño, fatiga, dolor, estrés, ánimo, molestias y preparación). No necesita cuenta.
        </p>
        <div className="dbtns">
          <Button
            variant="accent"
            icon={Link2}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const s = await create({ title: `Wellness · ${session.name}`, date: session.date, sessionId: session.id, kinds: ['club'] });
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
          {!players.some((p) => p.active) && <span className="hint">Si cargas el plantel, podrán elegir su nombre.</span>}
        </div>
      </div>
    );

  return <SurveyResults survey={survey} compact />;
}
