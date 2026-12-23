import { useEffect, useState, type FormEvent } from 'react';
import { SV_COMMENT, SV_KIND, svQuestions } from '../../data/club';
import { plain, suggest, writtenId } from '../../data/surveyNames';
import type { PublicSurvey } from '../../data/backend';
import type { WellnessResponse } from '../../data/types';
import { cloudAvailable } from '../../data/firebaseConfig';

const BASE = import.meta.env.BASE_URL;

/** Página que abre la jugadora desde el link (sin cuenta). */
export function PublicSurveyPage({ token }: { token: string }) {
  const [state, setState] = useState<'load' | 'ok' | 'none' | 'offline' | 'sent'>('load');
  const [s, setS] = useState<PublicSurvey | null>(null);
  const [name, setName] = useState('');
  // Jugador elegido de las sugerencias ('' = solo escribió su nombre)
  const [pid, setPid] = useState('');
  const [answers, setAnswers] = useState<WellnessResponse['answers']>({});
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Wellness · Murano Performance';
    if (!cloudAvailable) {
      setState('none');
      return;
    }
    import('../../data/cloud')
      .then(({ getPublicSurvey }) => getPublicSurvey(token))
      .then((data) => {
        setS(data);
        setState(data ? 'ok' : 'none');
      })
      .catch(() => setState(navigator.onLine ? 'none' : 'offline'));
  }, [token]);

  const qs = s ? svQuestions(s.kinds) : [];
  const options = s && !pid ? suggest(s.roster, name) : [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!s) return;
    if (!pid && plain(name).replace(/ /g, '').length < 2) return setErr('Escribe tu nombre.');
    if (!pid && options.length) return setErr('Toca tu nombre en la lista. Si no estás, escribe tu nombre y apellido completos.');
    const miss = qs.filter((q) => !q.free && !answers[q.id]).length;
    if (miss) return setErr(miss > 1 ? `Faltan ${miss} preguntas por responder.` : 'Falta 1 pregunta por responder.');
    // Las respuestas escritas son opcionales: si quedaron vacías, no se envían
    const sent = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]).filter(([, v]) => v !== ''));
    setErr('');
    setBusy(true);
    try {
      const { submitWellness } = await import('../../data/cloud');
      const r = await submitWellness(token, { playerId: pid || writtenId(name), name: pid ? s.roster[pid] : name.trim().replace(/\s+/g, ' '), answers: sent, comment: comment.trim() || undefined });
      if (r === 'ok') setState('sent');
      else setErr(r === 'cerrada' ? 'La encuesta se cerró.' : 'Ya enviaste tus respuestas para esta encuesta.');
    } catch {
      setErr('No se pudo enviar. Revisa tu conexión e inténtalo otra vez.');
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (state === 'load') body = <p>Cargando…</p>;
  else if (state === 'offline')
    body = (
      <>
        <h1>Sin conexión</h1>
        <p>Necesitas internet para responder. Vuelve a abrir el link cuando tengas señal.</p>
      </>
    );
  else if (state === 'none' || !s)
    body = (
      <>
        <h1>Link no válido</h1>
        <p>Pídele a tu entrenador que te envíe el link de nuevo.</p>
      </>
    );
  else if (state === 'sent')
    body = (
      <>
        <h1>¡Gracias!</h1>
        <p>Tus respuestas se enviaron al cuerpo técnico. Nos vemos en el entrenamiento.</p>
      </>
    );
  else if (!s.open)
    body = (
      <>
        <h1>Encuesta cerrada</h1>
        <p>Esta encuesta ya no recibe respuestas.</p>
      </>
    );
  else {
    let lastKind = '';
    body = (
      <>
        <h1>{s.title}</h1>
        <p className="svsub">
          {s.category} · {s.teamName}
        </p>
        <p className="svnote">Tus respuestas las ve solo el cuerpo técnico del club. Responde con sinceridad: sirve para cuidar tu salud y ajustar el entrenamiento.</p>
        <form onSubmit={submit} noValidate>
          <label className="svq" htmlFor="sv-nm">
            <b>Tu nombre y apellido</b>
            {Object.keys(s.roster).length > 0 && <small style={{ display: 'block' }}>Empieza a escribirlo y tócalo cuando aparezca.</small>}
          </label>
          <input
            id="sv-nm"
            className="svname"
            value={name}
            maxLength={80}
            autoComplete="off"
            placeholder="Escribe tu nombre"
            onChange={(e) => {
              setName(e.target.value);
              setPid('');
            }}
          />
          {pid ? (
            <p className="svpick ok">✓ Respondes como {s.roster[pid]}</p>
          ) : (
            options.length > 0 && (
              <div className="svopts" role="group" aria-label="Elige tu nombre">
                {options.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPid(id);
                      setName(label);
                      setErr('');
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )
          )}
          {qs.map((q) => {
            const head = s.kinds.length > 1 && q.kind !== lastKind ? SV_KIND[q.kind] : null;
            lastKind = q.kind;
            return (
              <div key={q.id}>
                {head && <h2>{head}</h2>}
                {q.free ? (
                  <>
                    <label className="svq" htmlFor={`sv-${q.id}`}>
                      <b>{q.text}</b>
                      <small style={{ display: 'block' }}>Opcional</small>
                    </label>
                    <input
                      id={`sv-${q.id}`}
                      className="svname"
                      value={String(answers[q.id] ?? '')}
                      maxLength={120}
                      autoComplete="off"
                      onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                    />
                  </>
                ) : (
                  <fieldset className="svq">
                    <legend>{q.text}</legend>
                    <div className={`svs ${q.opts ? 'svcol' : ''}`}>
                      {(q.opts ?? ['1', '2', '3', '4', '5']).map((label, i) => (
                        <label key={label}>
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            value={i + 1}
                            checked={answers[q.id] === i + 1}
                            onChange={() => setAnswers((a) => ({ ...a, [q.id]: i + 1 }))}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                    {q.scale && <small>{q.scale}</small>}
                  </fieldset>
                )}
              </div>
            );
          })}
          <label className="svq" htmlFor="sv-com">
            <b>{s.kinds.includes('club') ? SV_COMMENT : 'Comentario'}</b>
            <small style={{ display: 'block' }}>{s.kinds.includes('club') ? 'Opcional' : 'Opcional. Si tienes alguna molestia o lesión, cuéntanos dónde.'}</small>
          </label>
          <textarea id="sv-com" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
          <p className="sverr" role="alert">
            {err}
          </p>
          <button className="btn btn-accent btn-lg svsend" type="submit" disabled={busy}>
            {busy ? 'Enviando…' : 'Enviar'}
          </button>
        </form>
      </>
    );
  }

  return (
    <div className="svpage">
      <div className="svh">
        <img src={`${BASE}brand/mark-header.png`} alt="" />
        <b>
          MURANO <i>PERFORMANCE</i>
        </b>
      </div>
      <main className="svb">{body}</main>
    </div>
  );
}
