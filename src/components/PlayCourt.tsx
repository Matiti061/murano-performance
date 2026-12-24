import { useEffect, useMemo, useRef, useState } from 'react';
import type { Play } from '../data/plays';
import type { Drawing, Shape } from '../data/types';
import { Court } from './Court';
import { Button } from './ui';

type Point = [number, number];
const isBall = (id: string) => id.startsWith('ball');

/** Dónde está cada uno al empezar cada paso (y, en la última posición, al terminar). */
function framesOf(play: Play): Record<string, Point>[] {
  const frames: Record<string, Point>[] = [{ ...play.rival, ...play.own, ...play.balls }];
  for (const s of play.steps) frames.push({ ...frames[frames.length - 1], ...s.to });
  return frames;
}

/** Tiempo para leer la frase antes de pasar al paso siguiente. */
const readMs = (text: string) => 1000 + text.length * 32;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

function drawingAt(play: Play, from: Record<string, Point>, to: Record<string, Point>, t: number): Drawing {
  const arrows: Shape[] = [];
  const pieces: Shape[] = (play.cones ?? []).map(([x, y], i) => ({ t: 'cone', id: `cono-${i}`, x, y }));
  for (const id of Object.keys(from)) {
    const [ax, ay] = from[id];
    const [bx, by] = to[id];
    const k = isBall(id) ? t : ease(t);
    const x = ax + (bx - ax) * k;
    const y = ay + (by - ay) * k;
    // Flecha con lo que falta por recorrer.
    const left = Math.hypot(bx - x, by - y);
    if (left > 1.1) {
      const c = 0.7 / left;
      arrows.push({ t: 'arrow', id: `f-${id}`, kind: isBall(id) ? 'ball' : 'move', x1: x + (bx - x) * c, y1: y + (by - y) * c, x2: bx, y2: by });
    }
    const rival = Boolean(play.rival && id in play.rival);
    pieces.push(isBall(id) ? { t: 'ball', id, x, y } : { t: 'player', id, x, y, team: rival ? 'B' : 'A', label: rival ? id.replace(/^R/, '') : id });
  }
  return { view: play.view, shapes: [...arrows, ...pieces] };
}

/** Jugada animada, paso a paso, sobre la misma cancha de los dibujos. */
export function PlayCourt({ play, label, onClose }: { play: Play; label: string; onClose: () => void }) {
  const frames = useMemo(() => framesOf(play), [play]);
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const last = play.steps.length - 1;
  const [playing, setPlaying] = useState(true);
  /** Paso actual y milisegundos transcurridos dentro de él. */
  const [at, setAt] = useState({ step: 0, ms: 0 });

  // Que se vean juntos la cancha, la frase y los botones.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Con llaves: en navegadores nuevos scrollIntoView devuelve algo y React lo tomaría como limpieza.
    box.current?.scrollIntoView({ block: 'start' });
  }, []);

  const step = play.steps[at.step];
  const move = step.to ? (step.ms ?? 1200) : 0;
  const total = move + readMs(step.text);
  const ended = at.step === last && at.ms >= total;

  useEffect(() => {
    if (!playing) return;
    let prev = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      // Si la pestaña estuvo oculta, sigue desde donde quedó.
      const dt = Math.min(Math.max(now - prev, 0), 100);
      prev = now;
      setAt((c) => {
        const s = play.steps[c.step];
        const end = (s.to ? (s.ms ?? 1200) : 0) + readMs(s.text);
        const ms = c.ms + dt;
        if (ms < end) return { step: c.step, ms };
        return c.step < last ? { step: c.step + 1, ms: 0 } : { step: c.step, ms: end };
      });
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing, play, last]);

  useEffect(() => {
    if (ended) setPlaying(false);
  }, [ended]);

  const t = still || !move ? 1 : Math.min(at.ms / move, 1);
  const go = (n: number) => {
    setAt({ step: n, ms: 0 });
    setPlaying(true);
  };

  return (
    <div className="play" ref={box}>
      <Court drawing={drawingAt(play, frames[at.step], frames[at.step + 1], t)} label={label} className="court-thumb" />
      <p className="play-text" aria-live="polite">
        <b>
          Paso {at.step + 1} de {play.steps.length}
        </b>{' '}
        {step.text}
      </p>
      <div className="play-btns">
        <Button size="sm" disabled={at.step === 0} onClick={() => go(at.step - 1)}>
          Anterior
        </Button>
        <Button size="sm" variant="accent" onClick={() => (ended ? go(0) : setPlaying(!playing))}>
          {ended ? 'Repetir' : playing ? 'Pausar' : 'Seguir'}
        </Button>
        <Button size="sm" disabled={at.step === last} onClick={() => go(at.step + 1)}>
          Siguiente
        </Button>
        <Button size="sm" onClick={onClose}>
          Ver dibujo
        </Button>
      </div>
    </div>
  );
}
