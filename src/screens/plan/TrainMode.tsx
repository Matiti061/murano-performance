import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Pause, Play, Presentation, RotateCcw, X } from 'lucide-react';
import { CourtThumb } from '../../components/Court';
import { PlayCourt } from '../../components/PlayCourt';
import { QuickBoard } from '../../components/QuickBoard';
import { Button, IconButton } from '../../components/ui';
import { blockRows, KINE, LIB_BASE, rowLabel, sessionBlocks } from '../../data/club';
import { playOf } from '../../data/plays';
import type { Drawing, PlanDoc } from '../../data/types';
import { goBack } from '../../lib/router';
import { todayISO } from '../../lib/util';

interface Step {
  /** Bloque y nombre: si se quita o cambia el ejercicio, el siguiente no hereda su tiempo. */
  id: string;
  label: string;
  title: string;
  lines: string[];
  min: number;
  drawing?: Drawing;
}

/** Lo que se hace en la cancha, en orden: los ejercicios de la sesión que tienen algo escrito, minutos o dibujo. */
export function trainSteps(doc: PlanDoc): Step[] {
  const val = (k: string) => (doc.cells[k] ?? '').trim();
  const ids = [...sessionBlocks(doc).flatMap((s) => s.items.map((r) => r[0])), ...KINE.flatMap((k) => blockRows(doc, k[0])), 'rec'];
  return ids.flatMap((id) => {
    const text = val(`${id}|t`);
    const min = Math.max(0, parseInt(val(`${id}|m`), 10) || 0);
    const drawing = doc.draw[id]?.shapes.length ? doc.draw[id] : undefined;
    if (!text && !min && !drawing) return [];
    const label = id === 'rec' ? 'Recuperación' : rowLabel(id);
    const [first, ...rest] = text.split('\n').map((l) => l.trim()).filter(Boolean);
    // La primera línea es el nombre del ejercicio, salvo que sea una explicación larga
    const named = Boolean(first) && first.length <= 80;
    return [{ id: `${id}|${named ? first : ''}`, label, title: named ? first : label, lines: named ? rest : first ? [first, ...rest] : [], min, drawing }];
  });
}

/** Tiempo de un ejercicio: lo acumulado, desde cuándo corre y los minutos que se le sumaron. */
interface Clock {
  acc: number;
  at: number | null;
  plus: number;
}
interface Saved {
  doc: string;
  day: string;
  i: number;
  clocks: Record<string, Clock>;
}
const KEY = 'mv.train';
const ZERO: Clock = { acc: 0, at: null, plus: 0 };

function load(doc: string): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null') as Saved | null;
    if (s && s.doc === doc && s.day === todayISO() && s.clocks && Number.isInteger(s.i)) return s;
  } catch {
    // Guardado dañado: se parte de cero
  }
  return { doc, day: todayISO(), i: 0, clocks: {} };
}

const elapsed = (c: Clock, now: number) => c.acc + (c.at ? Math.max(0, now - c.at) : 0);
const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Lo que falta del ejercicio; si no tiene minutos, lo que lleva. */
function reading(step: Step, c: Clock, now: number): { text: string; over: boolean } {
  const e = elapsed(c, now);
  const total = step.min * 60000 + c.plus * 60000;
  if (!total) return { text: mmss(e), over: false };
  const left = total - e;
  return left > 0 ? { text: mmss(Math.ceil(left / 1000) * 1000), over: false } : { text: `+${mmss(-left)}`, over: true };
}

/** La pantalla no se apaga mientras esta vista está abierta (si el celular lo permite). */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let off = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const l = await navigator.wakeLock?.request('screen');
        if (off) void l?.release();
        else lock = l;
      } catch {
        // Batería baja o navegador sin esta función: la pantalla se apaga como siempre
      }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      off = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release();
    };
  }, []);
}

/** Para dirigir de pie: un ejercicio a la vez, dibujo grande y cronómetro. */
export function TrainMode({ doc }: { doc: PlanDoc }) {
  const steps = useMemo(() => trainSteps(doc), [doc]);
  const [st, setSt] = useState(() => load(doc.id));
  const [now, setNow] = useState(Date.now);
  const [board, setBoard] = useState(false);
  const [play, setPlay] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<AudioContext | null>(null);
  useAwake();

  const i = Math.min(Math.max(0, st.i), Math.max(0, steps.length - 1));
  const step = steps[i];
  const clockOf = useCallback((id: string) => st.clocks[id] ?? ZERO, [st.clocks]);
  const running = steps.find((s) => clockOf(s.id).at);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {
      // Sin espacio: el cronómetro sigue, pero no se recupera al recargar
    }
  }, [st]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running]);

  // Aviso al cumplirse el tiempo: suena y vibra una sola vez
  const rung = useRef(new Set<string>());
  const over = running ? reading(running, clockOf(running.id), now).over : false;
  useEffect(() => {
    if (!running) return;
    if (!over) {
      rung.current.delete(running.id);
      return;
    }
    if (rung.current.has(running.id)) return;
    rung.current.add(running.id);
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    const a = audio.current;
    if (!a) return;
    [0, 0.35, 0.7].forEach((d) => {
      const o = a.createOscillator();
      const g = a.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.4, a.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + d + 0.28);
      o.connect(g).connect(a.destination);
      o.start(a.currentTime + d);
      o.stop(a.currentTime + d + 0.3);
    });
  }, [running, over]);

  const go = (n: number) => {
    setPlay(false);
    setSt((s) => ({ ...s, i: n }));
    root.current?.scrollTo({ top: 0 });
  };
  const setClock = (id: string, fn: (c: Clock, t: number) => Clock) => {
    const t = Date.now();
    setNow(t);
    setSt((s) => ({ ...s, clocks: { ...s.clocks, [id]: fn(s.clocks[id] ?? ZERO, t) } }));
  };
  const start = (id: string) => {
    // El sonido solo se permite si se prepara con un toque
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    } catch {
      // Sin sonido: queda la vibración y el color
    }
    const t = Date.now();
    setNow(t);
    setSt((s) => ({
      ...s,
      clocks: Object.fromEntries(
        [...new Set([...Object.keys(s.clocks), id])].map((k) => {
          const c = s.clocks[k] ?? ZERO;
          if (k === id) return [k, { ...c, at: c.at ?? t }];
          return [k, { ...c, acc: elapsed(c, t), at: null }];
        }),
      ),
    }));
  };
  const exit = () => goBack(`p/${doc.id}`);

  const header = (
    <header>
      <b>{doc.name || 'Sesión'}</b>
      <Button size="sm" icon={Presentation} onClick={() => setBoard(true)}>
        Pizarra
      </Button>
      <IconButton icon={X} label="Salir de la vista de cancha" onClick={exit} />
    </header>
  );
  if (!step)
    return (
      <div className="mp-live">
        {header}
        <p className="hint">Esta sesión todavía no tiene ejercicios. Escríbelos en la sesión y vuelve aquí para dirigirla.</p>
        {board && <QuickBoard onClose={() => setBoard(false)} />}
      </div>
    );

  const c = clockOf(step.id);
  const r = reading(step, c, now);
  const used = elapsed(c, now) > 0;
  const lib = LIB_BASE.find((x) => x.name === step.title);
  const anim = lib && playOf(lib);
  const last = i === steps.length - 1;

  return (
    <div className="mp-live tr" ref={root}>
      {header}
      <div className="tr-nums" role="group" aria-label="Ejercicios de la sesión">
        {steps.map((s, n) => (
          <button
            key={s.id}
            type="button"
            aria-current={n === i ? 'step' : undefined}
            aria-label={`Ejercicio ${n + 1}: ${s.title}`}
            className={elapsed(clockOf(s.id), now) > 0 ? 'used' : ''}
            onClick={() => go(n)}
          >
            {n + 1}
          </button>
        ))}
      </div>

      <article className="tr-card">
        <div className="tr-head">
          <p>
            {step.title === step.label ? `Ejercicio ${i + 1} de ${steps.length}` : step.label}
            {step.min ? ` · ${step.min} min` : ''}
          </p>
          <h1>{step.title}</h1>
        </div>
        <div className="tr-txt">
          {step.lines.map((l, n) => {
            const m = /^(Consignas|Volumen):\s*(.+)$/i.exec(l);
            return m ? (
              <p key={n} className="tr-key">
                <span>{m[1]}</span>
                {m[2]}
              </p>
            ) : (
              <p key={n}>{l}</p>
            );
          })}
        </div>
        {play && anim ? (
          <div className="tr-draw">
            <PlayCourt play={anim} label={`Jugada de ${step.title}`} onClose={() => setPlay(false)} />
          </div>
        ) : (
          step.drawing && (
            <div className="tr-draw">
              <CourtThumb drawing={step.drawing} label={`Dibujo de ${step.title}`} />
              {anim && (
                <Button icon={Play} onClick={() => setPlay(true)}>
                  Ver jugada
                </Button>
              )}
            </div>
          )
        )}
      </article>

      <div className="tr-bar">
        {running && running.id !== step.id && (
          <button type="button" className={`tr-other ${over ? 'over' : ''}`} onClick={() => go(steps.indexOf(running))}>
            Sigue corriendo: {running.title} · {reading(running, clockOf(running.id), now).text}
          </button>
        )}
        <div className="tr-clock">
          <span className={`tr-time ${r.over ? 'over' : ''}`} role="timer">
            {r.text}
          </span>
          {c.at ? (
            <Button size="lg" icon={Pause} onClick={() => setClock(step.id, (x, t) => ({ ...x, acc: elapsed(x, t), at: null }))}>
              Pausar
            </Button>
          ) : (
            <Button size="lg" variant="accent" icon={Play} onClick={() => start(step.id)}>
              {used ? 'Seguir' : 'Empezar'}
            </Button>
          )}
          {step.min > 0 && (
            <Button size="lg" onClick={() => setClock(step.id, (x) => ({ ...x, plus: x.plus + 1 }))}>
              +1 min
            </Button>
          )}
          {(used || c.plus > 0) && <IconButton icon={RotateCcw} label="Reiniciar el tiempo" onClick={() => setClock(step.id, (x, t) => ({ acc: 0, at: x.at ? t : null, plus: 0 }))} />}
        </div>
        <div className="tr-go">
          <Button size="lg" icon={ArrowLeft} disabled={i === 0} onClick={() => go(i - 1)}>
            Anterior
          </Button>
          {last ? (
            <Button size="lg" variant="primary" icon={Check} onClick={exit}>
              Terminar
            </Button>
          ) : (
            <Button size="lg" variant="primary" icon={ArrowRight} onClick={() => go(i + 1)}>
              Siguiente
            </Button>
          )}
        </div>
      </div>
      {board && <QuickBoard onClose={() => setBoard(false)} />}
    </div>
  );
}
