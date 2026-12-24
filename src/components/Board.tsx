import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Eraser,
  MousePointer2,
  MoveUpRight,
  Pencil,
  Redo2,
  Spline,
  Trash2,
  Triangle,
  Type,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { BALL_SEAMS, Court, PEN_COLORS, VIEWBOX } from './Court';
import { IconButton, Segmented } from './ui';
import { useFeedback } from './feedback';
import type { CourtView, Drawing, Shape } from '../data/types';
import { useI18n, type TKey } from '../lib/i18n';
import { clamp, uid } from '../lib/util';

type Tool = 'select' | 'playerA' | 'playerB' | 'ball' | 'cone' | 'move' | 'pass' | 'pen' | 'text' | 'eraser';

// Íconos propios para herramientas sin equivalente en lucide
const DotIcon = (filled: boolean): LucideIcon =>
  (({ size = 20 }: { size?: number | string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="8" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" />
    </svg>
  )) as unknown as LucideIcon;
const BallIcon = (({ size = 20 }: { size?: number | string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    {[0, 120, 240].map((a) => (
      <path key={a} d={BALL_SEAMS} transform={`translate(12 12) rotate(${a}) scale(9)`} strokeWidth={0.16} />
    ))}
  </svg>
)) as unknown as LucideIcon;
const PassIcon = (({ size = 20 }: { size?: number | string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M5 19 L17 7" strokeDasharray="3 3" />
    <path d="M10 7h7v7" />
  </svg>
)) as unknown as LucideIcon;

const TOOLS: { id: Tool; icon: LucideIcon; key: TKey }[] = [
  { id: 'select', icon: MousePointer2, key: 'board.tool.select' },
  { id: 'playerA', icon: DotIcon(true), key: 'board.tool.playerA' },
  { id: 'playerB', icon: DotIcon(false), key: 'board.tool.playerB' },
  { id: 'ball', icon: BallIcon, key: 'board.tool.ball' },
  { id: 'cone', icon: Triangle, key: 'board.tool.cone' },
  { id: 'move', icon: MoveUpRight, key: 'board.tool.move' },
  { id: 'pass', icon: PassIcon, key: 'board.tool.pass' },
  { id: 'pen', icon: Pencil, key: 'board.tool.pen' },
  { id: 'text', icon: Type, key: 'board.tool.text' },
  { id: 'eraser', icon: Eraser, key: 'board.tool.eraser' },
];

const POINT_SHAPES = new Set(['player', 'ball', 'cone', 'text']);

type Drag =
  | { kind: 'move'; id: string; start: { x: number; y: number }; orig: Shape; before: Shape[]; moved: boolean }
  | { kind: 'handle'; id: string; handle: 1 | 2; before: Shape[]; moved: boolean }
  | { kind: 'curve'; id: string; t: number; before: Shape[]; moved: boolean }
  | { kind: 'arrow'; shape: Extract<Shape, { t: 'arrow' }> }
  | { kind: 'pen'; shape: Extract<Shape, { t: 'pen' }> };

function nextLabel(shapes: Shape[], team: 'A' | 'B'): string {
  const used = new Set(shapes.filter((s) => s.t === 'player' && s.team === team).map((s) => (s as { label: string }).label));
  for (let i = 1; i < 100; i++) if (!used.has(String(i))) return String(i);
  return '';
}

/** Simplificación Ramer–Douglas–Peucker para trazos a mano alzada. */
function simplify(pts: number[], eps = 0.04): number[] {
  const n = pts.length / 2;
  if (n < 3) return pts;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = pts[a * 2], ay = pts[a * 2 + 1], bx = pts[b * 2], by = pts[b * 2 + 1];
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1e-9;
    let maxD = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i * 2] - dx * pts[i * 2 + 1] + bx * ay - by * ax) / len;
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > eps && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(Math.round(pts[i * 2] * 100) / 100, Math.round(pts[i * 2 + 1] * 100) / 100);
  return out;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

type Arrow = Extract<Shape, { t: 'arrow' }>;

/** En qué parte de la línea se tocó (0 = inicio, 1 = punta) y a qué distancia de cada extremo. */
function touchOnArrow(s: Arrow, p: { x: number; y: number }) {
  const qx = s.qx ?? (s.x1 + s.x2) / 2;
  const qy = s.qy ?? (s.y1 + s.y2) / 2;
  let t = 0.5;
  let best = Infinity;
  for (let i = 0; i <= 40; i++) {
    const k = i / 40;
    const x = (1 - k) ** 2 * s.x1 + 2 * k * (1 - k) * qx + k * k * s.x2;
    const y = (1 - k) ** 2 * s.y1 + 2 * k * (1 - k) * qy + k * k * s.y2;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < best) {
      best = d;
      t = k;
    }
  }
  return { t, toEnd: Math.min(Math.hypot(p.x - s.x1, p.y - s.y1), Math.hypot(p.x - s.x2, p.y - s.y2)) };
}

function straighten(s: Arrow): Arrow {
  const { qx: _qx, qy: _qy, ...rest } = s;
  return rest;
}

/** Curva la línea para que pase por `p` sin mover las puntas. Casi recta queda recta. */
function bend(s: Arrow, t: number, p: { x: number; y: number }): Arrow {
  const k = clamp(t, 0.25, 0.75);
  const w = 2 * k * (1 - k);
  const qx = (p.x - (1 - k) ** 2 * s.x1 - k * k * s.x2) / w;
  const qy = (p.y - (1 - k) ** 2 * s.y1 - k * k * s.y2) / w;
  const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1;
  const off = Math.abs((s.x2 - s.x1) * (qy - s.y1) - (s.y2 - s.y1) * (qx - s.x1)) / len;
  if (off < 0.3) return straighten(s);
  return { ...s, qx: r2(clamp(qx, -5, 25)), qy: r2(clamp(qy, -5, 25)) };
}

/** Mueve una punta; si la línea está curva, la curva la acompaña. */
function moveEnd(s: Arrow, end: 1 | 2, p: { x: number; y: number }): Arrow {
  const dx = p.x - (end === 1 ? s.x1 : s.x2);
  const dy = p.y - (end === 1 ? s.y1 : s.y2);
  const q = s.qx !== undefined && s.qy !== undefined ? { qx: r2(s.qx + dx / 2), qy: r2(s.qy + dy / 2) } : {};
  return end === 1 ? { ...s, ...q, x1: p.x, y1: p.y } : { ...s, ...q, x2: p.x, y2: p.y };
}

function translate(s: Shape, dx: number, dy: number): Shape {
  switch (s.t) {
    case 'arrow':
      return {
        ...s,
        x1: r2(s.x1 + dx),
        y1: r2(s.y1 + dy),
        x2: r2(s.x2 + dx),
        y2: r2(s.y2 + dy),
        ...(s.qx !== undefined && s.qy !== undefined ? { qx: r2(s.qx + dx), qy: r2(s.qy + dy) } : {}),
      };
    case 'pen':
      return { ...s, pts: s.pts.map((p, i) => r2(p + (i % 2 ? dy : dx))) };
    default:
      return { ...s, x: r2(s.x + dx), y: r2(s.y + dy) };
  }
}

/** Lo que las herramientas de la pizarra digital pueden ver y cambiar. */
export interface BoardApi {
  view: CourtView;
  shapes: Shape[];
  /** Cambia el dibujo; se puede deshacer. */
  replace: (shapes: Shape[], view?: CourtView) => void;
}

/**
 * Editor de pizarra a pantalla completa. Funciona con dedo, lápiz o mouse (Pointer Events).
 * Siempre guarda al cerrar; los errores se corrigen con Deshacer.
 */
export function Board({
  open,
  initial,
  title,
  quick,
  quickHint,
  onChange,
  onClose,
}: {
  open: boolean;
  initial?: Drawing;
  title: string;
  /** Pizarra digital: accesos rápidos en lugar del título. */
  quick?: (api: BoardApi) => ReactNode;
  /** Texto de ayuda propio mientras se mueven fichas. */
  quickHint?: (shapes: Shape[]) => string | undefined;
  /** Avisa cada cambio, para no perder el dibujo si se apaga el celular. */
  onChange?: (drawing: Drawing) => void;
  onClose: (drawing: Drawing | undefined) => void;
}) {
  const { t } = useI18n();
  const { confirm } = useFeedback();
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<CourtView>(initial?.view ?? 'full');
  const [shapes, setShapes] = useState<Shape[]>(initial?.shapes ?? []);
  const [tool, setTool] = useState<Tool>('playerA');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [penColor, setPenColor] = useState(PEN_COLORS[0]);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [, force] = useState(0);
  const past = useRef<Shape[][]>([]);
  const future = useRef<Shape[][]>([]);
  const drag = useRef<Drag | null>(null);
  const pointerId = useRef<number | null>(null);
  const labelEdit = useRef<string | null>(null);
  const shapesRef = useRef(shapes);
  shapesRef.current = shapes;

  // Reinicia el estado cada vez que se abre
  useEffect(() => {
    if (open) {
      setView(initial?.view ?? 'full');
      setShapes(initial?.shapes ?? []);
      setSelectedId(null);
      setTool((initial?.shapes.length ?? 0) > 0 ? 'select' : 'playerA');
      past.current = [];
      future.current = [];
      labelEdit.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    if (open) onChangeRef.current?.({ view, shapes });
  }, [open, view, shapes]);

  const commit = useCallback((next: Shape[], before: Shape[] = shapesRef.current) => {
    past.current.push(before);
    if (past.current.length > 100) past.current.shift();
    future.current = [];
    labelEdit.current = null;
    setShapes(next);
    force((n) => n + 1); // al soltar una ficha las formas no cambian, pero Deshacer debe activarse
  }, []);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(shapesRef.current);
    labelEdit.current = null;
    setShapes(prev);
    setSelectedId(null);
    force((n) => n + 1);
  }, []);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(shapesRef.current);
    labelEdit.current = null;
    setShapes(next);
    setSelectedId(null);
    force((n) => n + 1);
  }, []);

  const removeShape = useCallback(
    (id: string) => {
      commit(shapesRef.current.filter((s) => s.id !== id));
      setSelectedId((cur) => (cur === id ? null : cur));
    },
    [commit],
  );

  const close = useCallback(() => {
    onClose(shapesRef.current.length ? { view, shapes: shapesRef.current } : undefined);
  }, [onClose, view]);

  // Botón "atrás" del celular: cierra la pizarra guardando, en lugar de salir de la pantalla
  const closeRef = useRef(close);
  closeRef.current = close;
  const mounted = useRef(false);
  useEffect(() => {
    if (!open) return;
    mounted.current = true;
    if (!window.history.state?.mvBoard) window.history.pushState({ mvBoard: true }, '');
    const onPop = () => {
      // Con una ventana encima, "atrás" cierra solo esa ventana
      if (document.querySelector('.board ~ .modal-backdrop')) {
        window.history.pushState({ mvBoard: true }, '');
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      } else closeRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      mounted.current = false;
      window.removeEventListener('popstate', onPop);
      // Diferido: si el efecto se vuelve a montar enseguida (modo estricto de React) no se toca el historial
      setTimeout(() => {
        if (!mounted.current && window.history.state?.mvBoard) window.history.back();
      }, 0);
    };
  }, [open]);

  // Teclado: deshacer/rehacer, borrar, cerrar
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.board ~ .modal-backdrop')) return; // hay una ventana encima
      const inField = (e.target as HTMLElement)?.closest('input, textarea');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inField) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !inField) {
        e.preventDefault();
        redo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && !inField) {
        e.preventDefault();
        removeShape(selectedId);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [open, selectedId, undo, redo, removeShape, close]);

  const toPoint = (e: RPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current!;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const vb = VIEWBOX[view];
    return { x: r2(clamp(p.x, vb.x + 0.2, vb.x + vb.w - 0.2)), y: r2(clamp(p.y, vb.y + 0.2, vb.y + vb.h - 0.2)) };
  };

  const onPointerDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (pointerId.current !== null) return; // ignorar segundo dedo
    if (e.button !== undefined && e.button > 0) return;
    const p = toPoint(e);
    const target = (e.target as Element).closest('[data-id]');
    const hitId = target?.getAttribute('data-id') ?? null;
    const handle = target?.getAttribute('data-handle');
    const hit = hitId ? shapesRef.current.find((s) => s.id === hitId) : undefined;

    const start = (d: Drag) => {
      drag.current = d;
      pointerId.current = e.pointerId;
      svgRef.current?.setPointerCapture(e.pointerId);
    };

    if (tool === 'eraser') {
      if (hit) removeShape(hit.id);
      return;
    }
    // Segundo toque sobre la línea elegida: se curva y las puntas quedan fijas.
    if (hit?.t === 'arrow' && hit.id === selectedId && (handle === 'mid' || !handle || tool !== 'select')) {
      const { t, toEnd } = touchOnArrow(hit, p);
      // Con las herramientas de línea, cerca de una punta se empieza una línea nueva.
      if (handle === 'mid' || tool === 'select' || toEnd > 0.7) {
        start({ kind: 'curve', id: hit.id, t: handle === 'mid' ? 0.5 : t, before: shapesRef.current, moved: false });
        return;
      }
    }
    if (tool === 'select' && handle && hit?.t === 'arrow') {
      start({ kind: 'handle', id: hit.id, handle: handle === '1' ? 1 : 2, before: shapesRef.current, moved: false });
      return;
    }
    const placing = tool === 'playerA' || tool === 'playerB' || tool === 'ball' || tool === 'cone' || tool === 'text';
    if (hit && (tool === 'select' || (placing && POINT_SHAPES.has(hit.t)))) {
      setSelectedId(hit.id);
      start({ kind: 'move', id: hit.id, start: p, orig: hit, before: shapesRef.current, moved: false });
      return;
    }
    switch (tool) {
      case 'select':
        setSelectedId(null);
        return;
      case 'playerA':
      case 'playerB': {
        const team = tool === 'playerA' ? 'A' : 'B';
        const s: Shape = { t: 'player', id: uid(6), x: p.x, y: p.y, team, label: nextLabel(shapesRef.current, team) };
        commit([...shapesRef.current, s]);
        setSelectedId(s.id);
        return;
      }
      case 'ball':
      case 'cone': {
        const s: Shape = { t: tool, id: uid(6), x: p.x, y: p.y };
        commit([...shapesRef.current, s]);
        setSelectedId(null);
        return;
      }
      case 'text': {
        const s: Shape = { t: 'text', id: uid(6), x: p.x, y: p.y, text: '', color: penColor };
        commit([...shapesRef.current, s]);
        setSelectedId(s.id);
        setTool('select');
        setTimeout(() => document.getElementById('board-label-input')?.focus(), 50);
        return;
      }
      case 'move':
      case 'pass': {
        const s = { t: 'arrow' as const, id: uid(6), x1: p.x, y1: p.y, x2: p.x, y2: p.y, kind: tool === 'pass' ? ('ball' as const) : ('move' as const) };
        setDraft(s);
        setSelectedId(null);
        start({ kind: 'arrow', shape: s });
        return;
      }
      case 'pen': {
        const s = { t: 'pen' as const, id: uid(6), pts: [p.x, p.y], color: penColor };
        setDraft(s);
        setSelectedId(null);
        start({ kind: 'pen', shape: s });
        return;
      }
    }
  };

  const onPointerMove = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== pointerId.current) return;
    const p = toPoint(e);
    if (d.kind === 'move') {
      const dx = p.x - d.start.x;
      const dy = p.y - d.start.y;
      if (!d.moved && Math.hypot(dx, dy) < 0.08) return;
      d.moved = true;
      setShapes(shapesRef.current.map((s) => (s.id === d.id ? translate(d.orig, dx, dy) : s)));
    } else if (d.kind === 'handle') {
      d.moved = true;
      setShapes(shapesRef.current.map((s) => (s.id === d.id && s.t === 'arrow' ? moveEnd(s, d.handle, p) : s)));
    } else if (d.kind === 'curve') {
      d.moved = true;
      setShapes(shapesRef.current.map((s) => (s.id === d.id && s.t === 'arrow' ? bend(s, d.t, p) : s)));
    } else if (d.kind === 'arrow') {
      d.shape = { ...d.shape, x2: p.x, y2: p.y };
      setDraft(d.shape);
    } else if (d.kind === 'pen') {
      const pts = d.shape.pts;
      const lx = pts[pts.length - 2], ly = pts[pts.length - 1];
      if (Math.hypot(p.x - lx, p.y - ly) < 0.06) return;
      d.shape = { ...d.shape, pts: [...pts, p.x, p.y] };
      setDraft(d.shape);
    }
  };

  const endPointer = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== pointerId.current) return;
    drag.current = null;
    pointerId.current = null;
    try {
      svgRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* ya liberado */
    }
    if ((d.kind === 'move' || d.kind === 'handle' || d.kind === 'curve') && d.moved) {
      commit(shapesRef.current, d.before);
    } else if (d.kind === 'arrow') {
      setDraft(null);
      const s = d.shape;
      if (Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 0.4) {
        commit([...shapesRef.current, s]);
        // Queda elegida para poder curvarla enseguida.
        setSelectedId(s.id);
      }
    } else if (d.kind === 'pen') {
      setDraft(null);
      const pts = simplify(d.shape.pts);
      if (pts.length >= 4) commit([...shapesRef.current, { ...d.shape, pts }]);
    }
  };

  const selected = shapes.find((s) => s.id === selectedId);

  const editLabel = (value: string) => {
    if (!selected || (selected.t !== 'player' && selected.t !== 'text')) return;
    if (labelEdit.current !== selected.id) {
      past.current.push(shapesRef.current);
      future.current = [];
      labelEdit.current = selected.id;
    }
    setShapes(
      shapesRef.current.map((s) =>
        s.id !== selected.id ? s : s.t === 'player' ? { ...s, label: value.slice(0, 3) } : s.t === 'text' ? { ...s, text: value.slice(0, 60) } : s,
      ),
    );
  };

  const duplicate = () => {
    if (!selected) return;
    const copy = translate({ ...selected, id: uid(6) }, 0.8, 0.8);
    if (copy.t === 'player') {
      copy.label = nextLabel(shapesRef.current, copy.team);
      delete copy.z;
      delete copy.z0;
      delete copy.set;
    }
    commit([...shapesRef.current, copy]);
    setSelectedId(copy.id);
  };

  const clearAll = async () => {
    if (!shapes.length) return;
    if (await confirm({ title: t('board.clearTitle'), text: t('board.clearText'), confirmLabel: t('board.clear'), danger: true })) {
      commit([]);
      setSelectedId(null);
    }
  };

  const replace = (next: Shape[], nextView?: CourtView) => {
    commit(next);
    if (nextView) setView(nextView);
    setSelectedId(null);
    setTool('select');
  };

  const isLine = (s: Shape) => s.t === 'arrow' || s.t === 'pen';
  const clearLines = () => {
    commit(shapesRef.current.filter((s) => !isLine(s)));
    setSelectedId(null);
  };

  if (!open) return null;

  const showColors = tool === 'pen' || tool === 'text' || selected?.t === 'text';

  return createPortal(
    <div className="board" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`board-top ${quick ? 'is-quick' : ''}`}>
        {quick ? (
          <div className="board-quick">{quick({ view, shapes, replace })}</div>
        ) : (
          <div className="board-title">
            <span className="eyebrow">{t('board.title')}</span>
            <strong>{title}</strong>
          </div>
        )}
        <Segmented
          size="sm"
          label={t('board.view')}
          value={view}
          onChange={setView}
          options={[
            { value: 'full', label: t('board.full') },
            { value: 'half', label: t('board.half') },
          ]}
        />
        <div className="board-top-actions">
          <IconButton icon={Undo2} label={t('board.undo')} onClick={undo} disabled={!past.current.length} />
          <IconButton icon={Redo2} label={t('board.redo')} onClick={redo} disabled={!future.current.length} className="board-redo" />
          {quick && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={clearLines} disabled={!shapes.some(isLine)} aria-label={t('board.clearLines')} title={t('board.clearLines')}>
              <Eraser size={16} aria-hidden />
              <span>{t('board.lines')}</span>
            </button>
          )}
          <IconButton icon={Trash2} label={t('board.clear')} onClick={clearAll} disabled={!shapes.length} />
          <button type="button" className="btn btn-accent btn-md" onClick={close}>
            <Check size={18} aria-hidden />
            <span>{t('common.done')}</span>
          </button>
        </div>
      </div>

      <div className="board-main">
        <div className="board-tools" role="toolbar" aria-label={t('board.tools')}>
          {TOOLS.map((x) => (
            <button
              key={x.id}
              type="button"
              className={`tool ${tool === x.id ? 'is-active' : ''} tool-${x.id}`}
              aria-pressed={tool === x.id}
              title={t(x.key)}
              onClick={() => {
                setTool(x.id);
                if (x.id !== 'select') setSelectedId(null);
              }}
            >
              <x.icon size={22} />
              <span>{t(x.key)}</span>
            </button>
          ))}
        </div>

        <div className="board-stage">
          <Court
            ref={svgRef}
            interactive
            drawing={{ view, shapes }}
            draft={draft}
            selectedId={selectedId}
            fixedEnds={tool !== 'select'}
            label={t('board.canvasLabel')}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
          />
        </div>
      </div>

      <div className="board-props" aria-live="polite">
        {showColors && (
          <div className="swatches" role="radiogroup" aria-label={t('board.color')}>
            {PEN_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={penColor === c}
                aria-label={c}
                className={`swatch ${penColor === c ? 'is-active' : ''}`}
                style={{ background: c }}
                onClick={() => {
                  setPenColor(c);
                  if (selected?.t === 'text') commit(shapes.map((s) => (s.id === selected.id ? { ...s, color: c } : s)));
                }}
              />
            ))}
          </div>
        )}
        {selected ? (
          <div className="board-selection">
            {(selected.t === 'player' || selected.t === 'text') && (
              <input
                id="board-label-input"
                className="input input-sm"
                aria-label={selected.t === 'player' ? t('board.label') : t('board.text')}
                placeholder={selected.t === 'player' ? t('board.label') : t('board.text')}
                value={selected.t === 'player' ? selected.label : selected.text}
                maxLength={selected.t === 'player' ? 3 : 60}
                onChange={(e) => editLabel(e.target.value)}
              />
            )}
            {/* Una cosa u otra: si la barra creciera, la cancha se movería bajo el dedo. */}
            {selected.t === 'arrow' &&
              (selected.qx === undefined ? (
                <p className="board-hint">{t('board.hint.curve')}</p>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => commit(shapes.map((s) => (s.id === selected.id && s.t === 'arrow' ? straighten(s) : s)))}
                >
                  <Spline size={16} aria-hidden />
                  <span>{t('board.straighten')}</span>
                </button>
              ))}
            <IconButton icon={Copy} label={t('board.duplicate')} onClick={duplicate} variant="secondary" />
            <IconButton icon={Trash2} label={t('common.delete')} onClick={() => removeShape(selected.id)} variant="danger" />
          </div>
        ) : (
          !showColors && <p className="board-hint">{(tool === 'select' && quickHint?.(shapes)) || t(`board.hint.${tool}` as TKey)}</p>
        )}
      </div>
    </div>,
    document.body,
  );
}
