import { useEffect, useState, type FormEvent } from 'react';
import { SV_COMMENT, SV_KIND, svIsOpen, svQuestions } from '../../data/club';
import { plain, suggest, writtenId } from '../../data/surveyNames';
import type { PublicSurvey } from '../../data/backend';
import type { WellnessResponse } from '../../data/types';
import { isDemo } from '../../data/demoFlag';
import { cloudAvailable } from '../../data/firebaseConfig';
import { todayISO } from '../../lib/util';

const BASE = import.meta.env.BASE_URL;
/** Cuánto se espera antes de avisar que la señal está lenta. */
const SLOW = 6000;

// En el celular de la jugadora quedan su nombre (para no escribirlo cada vez) y qué encuestas respondió
const ME = 'mv.sv.me';
const SENT = 'mv.sv.sent';
const recall = <T,>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) || 'null') as T) ?? fallback;
  } catch {
    return fallback;
  }
};
const keep = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // Navegación privada: la próxima vez escribe su nombre de nuevo
  }
};
type Sent = [token: string, name: string][];
const sentAs = (token: string) => recall<Sent>(SENT, []).find(([t]) => t === token)?.[1] ?? '';

/** En el acceso de prueba, las encuestas del club ficticio están en la misma pestaña. */
const source = () => (isDemo() ? import('../../data/demo') : import('../../data/cloud'));

/** Página que abre la jugadora desde el link (sin cuenta). */
export function PublicSurveyPage({ token }: { token: string }) {
  const [state, setState] = useState<'load' | 'ok' | 'none' | 'offline' | 'sent' | 'again'>('load');
  const [s, setS] = useState<PublicSurvey | null>(null);
  const [name, setName] = useState('');
  // Jugador elegido de las sugerencias ('' = solo escribió su nombre)
  const [pid, setPid] = useState('');
  const [answers, setAnswers] = useState<WellnessResponse['answers']>({});
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  // Tras un intento de enviar se marcan las preguntas sin responder
  const [tried, setTried] = useState(false);
  const [who, setWho] = useState(() => sentAs(token));

  useEffect(() => {
    const title = document.title;
    document.title = 'Wellness · Murano Performance';
    return () => {
      document.title = title;
    };
  }, []);

  useEffect(() => {
    if (!cloudAvailable && !isDemo()) {
      setState('none');
      return;
    }
    source()
      .then(({ getPublicSurvey }) => getPublicSurvey(token))
      .then((data) => {
        setS(data);
        setState(!data ? 'none' : sentAs(token) ? 'again' : 'ok');
        const me = plain(recall(ME, ''));
        const mine = data && me ? Object.entries(data.roster).filter(([, n]) => plain(n) === me) : [];
        if (mine.length === 1) {
          setPid(mine[0][0]);
          setName(mine[0][1]);
        }
      })
      .catch(() => setState(navigator.onLine ? 'none' : 'offline'));
  }, [token]);

  const qs = s ? svQuestions(s.kinds) : [];
  const options = s && !pid ? suggest(s.roster, name) : [];

  const missing = qs.filter((q) => !q.free && !answers[q.id]);
  const nameErr = pid ? '' : plain(name).replace(/ /g, '').length < 2 ? 'Escribe tu nombre.' : options.length ? 'Toca tu nombre en la lista. Si no estás, escribe tu nombre y apellido completos.' : '';

  /** Lleva a lo que falta: el botón de enviar está al final y la pregunta puede quedar muy arriba. */
  const goTo = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    (el?.matches('input') ? el : el?.querySelector('input'))?.focus({ preventScroll: true });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!s) return;
    setTried(true);
    if (nameErr) {
      setErr(nameErr);
      return goTo('sv-nm');
    }
    if (missing.length) {
      setErr(missing.length > 1 ? `Faltan ${missing.length} preguntas por responder. Están marcadas.` : 'Falta 1 pregunta por responder. Está marcada.');
      return goTo(`svq-${missing[0].id}`);
    }
    // Las respuestas escritas son opcionales: si quedaron vacías, no se envían
    const sent = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]).filter(([, v]) => v !== ''));
    setErr('');
    setBusy(true);
    // Sin señal el envío queda en espera y sale solo cuando vuelve: hay que decirlo
    const wait = setTimeout(() => setSlow(true), navigator.onLine ? SLOW : 0);
    try {
      const { submitWellness } = await source();
      const full = pid ? s.roster[pid] : name.trim().replace(/\s+/g, ' ');
      const r = await submitWellness(token, { playerId: pid || writtenId(name), name: full, answers: sent, comment: comment.trim() || undefined });
      if (r === 'ok') {
        if (!isDemo()) keep(ME, full);
        if (!isDemo()) keep(SENT, [[token, full], ...recall<Sent>(SENT, []).filter(([t]) => t !== token)].slice(0, 30));
        setWho(full);
        setState('sent');
      } else setErr(r === 'cerrada' ? 'La encuesta se cerró.' : 'Ya enviaste tus respuestas para esta encuesta.');
    } catch {
      setErr('No se pudo enviar. Revisa tu conexión e inténtalo otra vez.');
    } finally {
      clearTimeout(wait);
      setSlow(false);
      setBusy(false);
    }
  };

  const another = () => {
    setPid('');
    setName('');
    setAnswers({});
    setComment('');
    setErr('');
    setTried(false);
    setState('ok');
    window.scrollTo(0, 0);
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
  else if (state === 'again')
    body = (
      <>
        <h1>Ya respondiste</h1>
        <p>Las respuestas de {who} ya las tiene el cuerpo técnico. No hace falta enviarlas de nuevo.</p>
        {svIsOpen(s, todayISO()) && (
          <button type="button" className="btn btn-secondary btn-md" onClick={another}>
            Responder por otra persona
          </button>
        )}
      </>
    );
  else if (!svIsOpen(s, todayISO()))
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
            className={`svname ${tried && nameErr ? 'svmiss' : ''}`}
            aria-invalid={tried && Boolean(nameErr)}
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
            <p className="svpick ok">
              ✓ Respondes como {s.roster[pid]}
              <button
                type="button"
                onClick={() => {
                  setPid('');
                  setName('');
                }}
              >
                No soy yo
              </button>
            </p>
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
                  <fieldset id={`svq-${q.id}`} className={`svq ${tried && !answers[q.id] ? 'svmiss' : ''}`}>
                    <legend>{q.text}</legend>
                    {tried && !answers[q.id] && <small className="svneed">Elige una respuesta</small>}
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
          {slow && (
            <p className="svslow" role="status">
              Hay poca señal. Deja esta página abierta: tus respuestas se envían solas apenas vuelva.
            </p>
          )}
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
      {isDemo() && (
        <div className="demobar">
          <span>Así ve la encuesta una jugadora.</span>
          <a href={`#/wellness/${token}`}>Volver a la prueba</a>
        </div>
      )}
      <main className="svb">{body}</main>
    </div>
  );
}
