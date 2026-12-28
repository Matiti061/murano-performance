import { Copy, Eye, Link2, Lock, LockOpen, Trash2 } from 'lucide-react';
import { useApp, useTeam } from '../../data/store';
import { surveyRoster } from '../../data/surveyNames';
import { SV_COMMENT, svAlerts, svAnswer, svAvg, svDaily, svIsOpen, svLevel, svQuestions, svSummary, playerWords } from '../../data/club';
import type { Survey } from '../../data/types';
import { Bars } from '../../components/Charts';
import { Button, Spinner } from '../../components/ui';
import { useFeedback } from '../../components/feedback';
import { withSignal } from '../../lib/signal';
import { downloadText, todayISO } from '../../lib/util';
import { shareSurvey, surveyUrl, useResponses } from './api';

/** Resultados de una encuesta: promedios, alertas, quién falta y respuestas. */
export function SurveyResults({ survey, compact, onDeleted }: { survey: Survey; compact?: boolean; onDeleted?: () => void }) {
  const { backend, demo } = useApp();
  const { players, category, save, remove } = useTeam();
  const { toast, confirm } = useFeedback();
  const { list, error } = useResponses(survey.id);
  const qs = svQuestions(survey.kinds);
  const club = survey.kinds.includes('club');
  const scales = qs.filter((q) => q.scale);
  const choices = qs.filter((q) => q.opts);
  const roster = players.filter((p) => p.active);
  const answered = new Set((list ?? []).map((r) => r.playerId));
  const missing = roster.filter((p) => !answered.has(p.id));
  const alerts = list ? svAlerts(list) : [];
  const url = surveyUrl(survey.id);
  const isOpen = svIsOpen(survey, todayISO());
  // Quien responde sin estar en el plantel no cuenta para «cuántas faltan»
  const inRoster = roster.length - missing.length;
  const guests = (list?.length ?? 0) - inRoster;

  const toggle = async () => {
    const open = !isOpen;
    const late = open && svDaily(survey) && survey.date < todayISO();
    const done = () => save('surveys', { ...survey, open, late });
    try {
      await withSignal(async () => backend?.setSurveyOpen?.(survey.id, open, surveyRoster(roster), late), done);
      done();
    } catch {
      toast('No se pudo cambiar. Revisa tu conexión.', 'error');
    }
  };
  const del = async () => {
    if (!(await confirm({ title: 'Eliminar encuesta', text: `Se borran «${survey.title}» y todas sus respuestas. No se puede deshacer.`, confirmLabel: 'Eliminar', danger: true }))) return;
    try {
      await withSignal(async () => backend?.deleteSurvey?.(survey.id), () => remove('surveys', survey.id));
    } catch (e) {
      if ((e as { code?: string }).code === 'offline') return toast('No se pudo eliminar. Revisa tu conexión.', 'error');
      /* si no existe el documento público, igual se quita de la lista */
    }
    remove('surveys', survey.id);
    onDeleted?.();
  };
  const csv = () => {
    const head = ['Nombre', 'Fecha', ...qs.map((q) => q.text.replace(/\s+/g, ' ')), club ? SV_COMMENT : 'Comentario'];
    const rows = (list ?? []).map((r) => [r.name, new Date(r.at).toLocaleString('es-CL'), ...qs.map((q) => svAnswer(q, r.answers[q.id])), r.comment ?? '']);
    const text = [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
    downloadText(`wellness-${survey.date || 'encuesta'}.csv`, `\ufeff${text}`, 'text/csv');
  };

  return (
    <div className="stack">
      <div className="anc">
        <h3>
          {survey.title} · {category}
        </h3>
        {demo ? (
          <div className="svlink">
            <Button icon={Eye} variant="accent" onClick={() => shareSurvey(survey, category)}>
              Ver como jugadora
            </Button>
            <span className="hint">En el club real, este link se manda por WhatsApp.</span>
          </div>
        ) : (
          <div className="svlink">
            <input readOnly value={url} aria-label="Link para el equipo" onFocus={(e) => e.target.select()} />
            <Button
              icon={Copy}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  toast('Link copiado', 'success');
                } catch {
                  toast('Selecciona el link y cópialo a mano.', 'error');
                }
              }}
            >
              Copiar
            </Button>
            <Button icon={Link2} variant="accent" onClick={() => shareSurvey(survey, category)}>
              WhatsApp
            </Button>
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" icon={isOpen ? Lock : LockOpen} onClick={toggle}>
            {isOpen ? 'Cerrar encuesta' : 'Reabrir encuesta'}
          </Button>
          {!compact && (
            <>
              <Button size="sm" onClick={csv} disabled={!list?.length}>
                Descargar planilla (CSV)
              </Button>
              <Button size="sm" variant="danger" icon={Trash2} onClick={del}>
                Eliminar
              </Button>
            </>
          )}
        </div>
      </div>

      {list === null ? (
        <Spinner label="Cargando respuestas…" />
      ) : error ? (
        <p className="mwarn">No se pudieron cargar las respuestas. Revisa tu conexión.</p>
      ) : (
        <>
          <div className="ank">
            <div>
              <small>Respondieron</small>
              <b>
                {roster.length ? `${inRoster}/${roster.length}` : list.length}
              </b>
              {roster.length > 0 && guests > 0 && <em>y {guests} fuera del plantel</em>}
            </div>
            {club && (
              <div>
                <small>Con molestia o lesión</small>
                <b>{list.filter((r) => Number(r.answers.molestia) > 1).length}</b>
              </div>
            )}
            {scales.slice(0, 3).map((q) => {
              const a = svAvg(list, q.id);
              return (
                <div key={q.id}>
                  <small>{q.short}</small>
                  <b>{a === null ? '–' : a}</b>
                </div>
              );
            })}
            <div>
              <small>Piden atención</small>
              <b style={{ color: alerts.length ? 'var(--bad)' : undefined }}>{alerts.length}</b>
            </div>
          </div>

          <div className="ang">
            <div className="anc">
              <h3>Atención</h3>
              {alerts.length ? (
                <ul className="alerts">
                  {alerts.map((a) => (
                    <li key={a.playerId} className={a.level === 'red' ? 'al-red' : ''}>
                      <b>{a.name}</b>
                      <span>{a.w.join(' · ')}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="hint">{list.length ? 'Sin alertas.' : 'Todavía nadie responde. Comparte el link.'}</p>
              )}
            </div>
            <div className="anc">
              <h3>Faltan por responder ({missing.length})</h3>
              {missing.length ? (
                <div className="chips">
                  {missing.map((p) => (
                    <span key={p.id} className="chip">
                      {p.number !== undefined ? `${p.number} · ` : ''}
                      {p.name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="hint">{roster.length ? 'Respondieron todas.' : 'El plantel está vacío.'}</p>
              )}
            </div>
            {!compact && list.length > 0 && scales.length > 0 && (
              <div className="anc">
                <h3>Promedios (1 a 5)</h3>
                <Bars
                  rows={scales.map((q) => {
                    const a = svAvg(list, q.id) ?? 0;
                    const bad = q.highIsBad ? a >= 3.5 : a <= 2.5;
                    return { label: q.short, title: q.text, pct: (a / 5) * 100, text: `${String(a).replace('.', ',')}${bad ? ' · revisar' : ''}`, color: bad ? 'var(--s-com)' : 'var(--ch-real)' };
                  })}
                />
              </div>
            )}
            {!compact && list.length > 0 && (
              <div className="anc">
                <h3>Resumen</h3>
                <p>{svSummary(survey, list)}</p>
              </div>
            )}
          </div>

          {!compact && list.length > 0 && choices.length > 0 && (
            <div className="anc">
              <h3>Respuestas por pregunta</h3>
              <div className="svdists">
                {choices.map((q) => (
                  <div key={q.id}>
                    <h4>{q.text.split('\n')[0]}</h4>
                    {q.opts!.map((label, i) => {
                      const n = list.filter((r) => Number(r.answers[q.id]) === i + 1).length;
                      return (
                        <div key={label} className="svdist">
                          <span>{label}</span>
                          <i>
                            <b className={`lv${svLevel(q, i + 1)}`} style={{ width: `${(n / list.length) * 100}%` }} />
                          </i>
                          <em>{n}</em>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {list.length > 0 && (
            <div className="anc" style={{ overflow: 'auto' }}>
              <h3>Respuestas</h3>
              <table className="anrt">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Hora</th>
                    {qs.map((q) => (
                      <th key={q.id} title={q.text}>
                        {q.short}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td>{r.name}</td>
                      <td>{new Date(r.at).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}</td>
                      {qs.map((q) => (
                        <td key={q.id} className={svLevel(q, r.answers[q.id]) ? 'hi' : ''}>
                          {svAnswer(q, r.answers[q.id])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {list.some((r) => r.comment) && (
                <>
                  <h3>{club ? 'Mensajes para el entrenador' : 'Comentarios'}</h3>
                  {list
                    .filter((r) => r.comment)
                    .map((r) => (
                      <p key={r.id} className="small" style={{ margin: '4px 0' }}>
                        <b>{r.name}:</b> {r.comment}
                      </p>
                    ))}
                </>
              )}
            </div>
          )}
          <p className="hint">Las respuestas las ve solo el cuerpo técnico del club. Los resultados son una guía para conversar con cada {playerWords(category).one}, no un diagnóstico.</p>
        </>
      )}
    </div>
  );
}
