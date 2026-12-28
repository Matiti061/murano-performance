import { useState } from 'react';
import { ChevronLeft, ChevronRight, HeartPulse } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Button, EmptyState } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { useApp, useTeam } from '../../data/store';
import { SV_KIND, SV_NEW, playerWords, svIsOpen } from '../../data/club';
import type { WellnessKind } from '../../data/types';
import { navigate } from '../../lib/router';
import { todayISO } from '../../lib/util';
import { HomeFrame } from '../HomeFrame';
import { shareSurvey, useCreateSurvey } from './api';
import { SurveyResults } from './Results';

const PAGE = 12;

/** Encuestas por link (wellness, autoevaluación y opinión del entrenamiento). */
export function WellnessScreen({ token }: { token?: string }) {
  const { backend } = useApp();
  const { surveys, category } = useTeam();
  const [creating, setCreating] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const today = todayISO();
  const list = [...surveys].sort((a, b) => b.createdAt - a.createdAt);
  const sel = list.find((s) => s.id === token);

  return (
    <HomeFrame
      section="wellness"
      title="Wellness y encuestas"
      actions={
        backend?.kind === 'cloud' &&
        list.length > 0 && (
          <Button variant="accent" onClick={() => setCreating(true)} disabled={!category}>
            + Nuevo link
          </Button>
        )
      }
    >
      {backend?.kind !== 'cloud' ? (
        <EmptyState
          icon={HeartPulse}
          title="Para usar las encuestas necesitas una cuenta"
          text="Con tu cuenta creas un link, lo compartes por WhatsApp y ves cómo llega cada persona al entrenamiento."
          action={<Button onClick={() => navigate('ajustes')}>Iniciar sesión en Ajustes</Button>}
        />
      ) : (
        <>
          {!list.length ? (
            <EmptyState
              icon={HeartPulse}
              title="Todavía no hay encuestas"
              text="Crea un link y compártelo por WhatsApp con tu categoría antes del entrenamiento. También puedes crearlo desde cada sesión, en «Asistencia y wellness»."
              action={
                <Button variant="accent" onClick={() => setCreating(true)} disabled={!category}>
                  + Nuevo link
                </Button>
              }
            />
          ) : sel ? (
            <>
              <button type="button" className="sback" onClick={() => navigate('wellness')}>
                <ChevronLeft size={18} aria-hidden /> Todas las encuestas
              </button>
              <SurveyResults key={sel.id} survey={sel} onDeleted={() => navigate('wellness', { replace: true })} />
            </>
          ) : (
            <>
              <ul className="svl">
                {list.slice(0, shown).map((s) => {
                  const open = svIsOpen(s, today);
                  return (
                    <li key={s.id}>
                      <button type="button" className="svi" onClick={() => navigate(`wellness/${s.id}`)}>
                        <span>
                          <b>{s.title}</b>
                          <small>{s.date ? new Date(`${s.date}T00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Sin fecha'}</small>
                        </span>
                        <span className={`chip ${open ? 'ok' : ''}`}>{open ? 'Abierta' : 'Cerrada'}</span>
                        <ChevronRight size={18} aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {list.length > shown && (
                <Button block onClick={() => setShown((n) => n + PAGE)}>
                  Ver más antiguas ({list.length - shown})
                </Button>
              )}
            </>
          )}
        </>
      )}
      <NewSurveyDialog open={creating} onClose={() => setCreating(false)} />
    </HomeFrame>
  );
}

function NewSurveyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { category, players } = useTeam();
  const { toast } = useFeedback();
  const create = useCreateSurvey();
  const [title, setTitle] = useState('Wellness antes del entrenamiento');
  const [date, setDate] = useState(todayISO());
  const [kinds, setKinds] = useState<WellnessKind[]>(['club']);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const ok = async () => {
    if (!title.trim()) return setErr('Escribe un título.');
    if (!kinds.length) return setErr('Elige al menos un tipo de pregunta.');
    setBusy(true);
    try {
      const s = await create({ title: title.trim(), date, kinds });
      onClose();
      navigate(`wellness/${s.id}`);
      shareSurvey(s, category);
    } catch {
      setErr('No se pudo crear. Revisa tu conexión.');
      toast('No se pudo crear el link', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Nuevo link · ${category}`}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="accent" onClick={ok} disabled={busy}>
            Crear link
          </Button>
        </>
      }
    >
      <div className="stack">
        <label className="fld">
          Título
          <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Encuesta de la semana" />
        </label>
        <label className="fld">
          Fecha
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <fieldset className="fld" style={{ border: 0, padding: 0 }}>
          <legend style={{ marginBottom: 4 }}>Preguntas</legend>
          {SV_NEW.map((k) => (
            <label key={k} className="ckone">
              <input type="checkbox" checked={kinds.includes(k)} onChange={(e) => setKinds((l) => (e.target.checked ? [...l, k] : l.filter((x) => x !== k)))} /> {SV_KIND[k]}
            </label>
          ))}
        </fieldset>
        <p className="hint">{players.some((p) => p.active)
            ? `Cada ${playerWords(category).one} escribe su nombre y lo elige del plantel de ${category}.`
            : `Cada ${playerWords(category).one} escribe su nombre. Si cargas el plantel de ${category}, podrá elegirlo.`}{' '}
          El link no pide contraseña: compártelo solo con tu equipo. El de wellness se cierra solo al terminar el día.</p>
        {err && (
          <p className="form-error" role="alert">
            {err}
          </p>
        )}
      </div>
    </Modal>
  );
}
