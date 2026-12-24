import { forwardRef, useId, type PointerEventHandler, type ReactNode } from 'react';
import type { CourtView, Drawing, Shape } from '../data/types';

// Coordenadas en metros. Cancha 9 × 18 m, red en y = 9.
// Mitad superior (0–9) = campo rival · mitad inferior (9–18) = campo propio.

export const VIEWBOX: Record<CourtView, { x: number; y: number; w: number; h: number }> = {
  full: { x: -2, y: -2, w: 13, h: 22 },
  half: { x: -2, y: 8, w: 13, h: 12.5 },
};

// Colores de la cancha del club (madera clara sobre gris azulado).
export const COURT_COLORS = {
  free: '#e8eef4',
  court: '#f1cf9e',
  line: '#ffffff',
  net: '#26323f',
  teamA: '#0b1f3a',
  teamB: '#ffffff',
  move: '#14212f',
  ball: '#1f5fa8',
};

export const PEN_COLORS = ['#14212f', '#1f5fa8', '#c0392b', '#1d7a5a', '#e67e22'];

interface CourtProps {
  drawing?: Drawing;
  view?: CourtView;
  /** Forma provisoria (por ejemplo, una flecha que se está dibujando) */
  draft?: Shape | null;
  selectedId?: string | null;
  interactive?: boolean;
  /** Las puntas de la flecha elegida no se pueden mover (solo curvarla). */
  fixedEnds?: boolean;
  className?: string;
  label?: string;
  onPointerDown?: PointerEventHandler<SVGSVGElement>;
  onPointerMove?: PointerEventHandler<SVGSVGElement>;
  onPointerUp?: PointerEventHandler<SVGSVGElement>;
  onPointerCancel?: PointerEventHandler<SVGSVGElement>;
  children?: ReactNode;
}

export const Court = forwardRef<SVGSVGElement, CourtProps>(function Court(
  { drawing, view, draft, selectedId, interactive, fixedEnds, className = '', label, children, ...handlers },
  ref,
) {
  const uidRaw = useId();
  const uid = uidRaw.replace(/[^a-zA-Z0-9]/g, '');
  const v = VIEWBOX[view ?? drawing?.view ?? 'full'];
  const shapes = drawing?.shapes ?? [];

  return (
    <svg
      ref={ref}
      className={`court ${interactive ? 'court-interactive' : ''} ${className}`}
      viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={label}
      {...handlers}
    >
      <defs>
        <marker id={`mv-move-${uid}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={COURT_COLORS.move} />
        </marker>
        <marker id={`mv-ball-${uid}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={COURT_COLORS.ball} />
        </marker>
      </defs>
      <CourtBackground v={v} />
      <g className="shapes">
        {shapes.map((s) => (
          <ShapeView key={s.id} shape={s} uid={uid} selected={s.id === selectedId} interactive={interactive} fixedEnds={fixedEnds} />
        ))}
        {draft && <ShapeView shape={draft} uid={uid} interactive={false} />}
      </g>
      {children}
    </svg>
  );
});

function CourtBackground({ v }: { v: { x: number; y: number; w: number; h: number } }) {
  const lw = 0.06;
  return (
    <g className="court-bg" pointerEvents="none">
      <rect x={v.x} y={v.y} width={v.w} height={v.h} fill={COURT_COLORS.free} />
      <rect x={0} y={0} width={9} height={18} fill={COURT_COLORS.court} />
      <g stroke={COURT_COLORS.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={9} height={18} />
        <line x1={0} y1={6} x2={9} y2={6} />
        <line x1={0} y1={12} x2={9} y2={12} />
        <g strokeDasharray="0.15 0.2">
          <line x1={-1.75} y1={6} x2={0} y2={6} />
          <line x1={9} y1={6} x2={10.75} y2={6} />
          <line x1={-1.75} y1={12} x2={0} y2={12} />
          <line x1={9} y1={12} x2={10.75} y2={12} />
        </g>
      </g>
      {/* Red, postes y antenas */}
      <line x1={-1} y1={9} x2={10} y2={9} stroke={COURT_COLORS.net} strokeWidth={0.16} strokeLinecap="round" />
      <line x1={0} y1={8.7} x2={0} y2={9.3} stroke="#e5383b" strokeWidth={0.08} />
      <line x1={9} y1={8.7} x2={9} y2={9.3} stroke="#e5383b" strokeWidth={0.08} />
      <circle cx={-1} cy={9} r={0.18} fill={COURT_COLORS.net} />
      <circle cx={10} cy={9} r={0.18} fill={COURT_COLORS.net} />
    </g>
  );
}

/** Costuras de un tercio del balón (radio 1); se repiten girando 120°. */
export const BALL_SEAMS = 'M0,0 Q-.45,-.5 0,-1 M.405,0 Q.22,-.5 .53,-.848 M.665,.147 Q.62,-.2 .927,-.375';
const BALL_PANEL = 'M.405,0 Q.22,-.5 .53,-.848 A1,1 0 0 1 .927,-.375 Q.62,-.2 .665,.147 Q.54,.03 .405,0Z';

/** Balón de vóley azul y amarillo, de 0,3 m de radio en la cancha. */
function Volleyball() {
  const third = [0, 120, 240];
  return (
    <g transform="scale(0.3)">
      <circle r={1} fill="#ffd23f" />
      {third.map((a) => (
        <path key={a} d={BALL_PANEL} transform={`rotate(${a})`} fill="#1f5fa8" />
      ))}
      {third.map((a) => (
        <path key={a} d={BALL_SEAMS} transform={`rotate(${a})`} fill="none" stroke="#0b2f63" strokeWidth={0.07} />
      ))}
      <circle r={1} fill="none" stroke="#0b2f63" strokeWidth={0.13} />
    </g>
  );
}

function ShapeView({
  shape: s,
  uid,
  selected,
  interactive,
  fixedEnds,
}: {
  shape: Shape;
  uid: string;
  selected?: boolean;
  interactive?: boolean;
  fixedEnds?: boolean;
}) {
  const common = { 'data-id': s.id, className: `shape shape-${s.t} ${selected ? 'is-selected' : ''}` };
  switch (s.t) {
    case 'player': {
      const a = s.team === 'A';
      return (
        <g {...common} transform={`translate(${s.x} ${s.y})`}>
          {selected && <circle r={0.8} className="sel-ring" />}
          <circle r={0.56} fill={a ? COURT_COLORS.teamA : COURT_COLORS.teamB} stroke={a ? '#ffffff' : COURT_COLORS.teamA} strokeWidth={0.07} />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={s.label.length > 2 ? 0.42 : 0.56}
            fontWeight={700}
            fill={a ? '#ffffff' : COURT_COLORS.teamA}
            fontFamily="'Montserrat', system-ui, sans-serif"
            pointerEvents="none"
          >
            {s.label}
          </text>
        </g>
      );
    }
    case 'ball':
      return (
        <g {...common} transform={`translate(${s.x} ${s.y})`}>
          {selected && <circle r={0.5} className="sel-ring" />}
          <Volleyball />
        </g>
      );
    case 'cone':
      return (
        <g {...common} transform={`translate(${s.x} ${s.y})`}>
          {selected && <circle r={0.55} className="sel-ring" />}
          <path d="M0,-0.36 L0.3,0.24 L-0.3,0.24 Z" fill="#ffe45c" stroke="#0f2137" strokeWidth={0.05} strokeLinejoin="round" />
          <line x1={-0.17} y1={-0.02} x2={0.17} y2={-0.02} stroke="#e5383b" strokeWidth={0.06} />
        </g>
      );
    case 'arrow': {
      const ball = s.kind === 'ball';
      const d = s.qx !== undefined && s.qy !== undefined ? `M${s.x1},${s.y1} Q${s.qx},${s.qy} ${s.x2},${s.y2}` : `M${s.x1},${s.y1} L${s.x2},${s.y2}`;
      return (
        <g {...common}>
          {interactive && <path d={d} fill="none" stroke="transparent" strokeWidth={0.7} />}
          <path
            d={d}
            fill="none"
            stroke={ball ? COURT_COLORS.ball : COURT_COLORS.move}
            strokeWidth={ball ? 0.08 : 0.1}
            strokeDasharray={ball ? '0.28 0.2' : undefined}
            strokeLinecap="round"
            markerEnd={`url(#mv-${ball ? 'ball' : 'move'}-${uid})`}
            className={selected ? 'sel-line' : undefined}
          />
          {selected && (
            <>
              {!fixedEnds && (
                <>
                  <circle cx={s.x1} cy={s.y1} r={0.32} className="handle" data-handle="1" data-id={s.id} />
                  <circle cx={s.x2} cy={s.y2} r={0.32} className="handle" data-handle="2" data-id={s.id} />
                </>
              )}
              {/* Punto del medio: se arrastra para curvar */}
              <circle
                cx={(s.x1 + 2 * (s.qx ?? (s.x1 + s.x2) / 2) + s.x2) / 4}
                cy={(s.y1 + 2 * (s.qy ?? (s.y1 + s.y2) / 2) + s.y2) / 4}
                r={0.26}
                className="handle handle-mid"
                data-handle="mid"
                data-id={s.id}
              />
            </>
          )}
        </g>
      );
    }
    case 'pen': {
      const points = [];
      for (let i = 0; i < s.pts.length; i += 2) points.push(`${s.pts[i]},${s.pts[i + 1]}`);
      return (
        <g {...common}>
          {interactive && <polyline points={points.join(' ')} fill="none" stroke="transparent" strokeWidth={0.7} />}
          <polyline
            points={points.join(' ')}
            fill="none"
            stroke={s.color}
            strokeWidth={0.1}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={selected ? 'sel-line' : undefined}
          />
        </g>
      );
    }
    case 'text':
      return (
        <g {...common}>
          <text
            x={s.x}
            y={s.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={0.6}
            fontWeight={700}
            fill={s.color}
            stroke={s.color === '#0f2137' ? '#ffffff' : '#0f2137'}
            strokeWidth={0.12}
            paintOrder="stroke"
            fontFamily="'Montserrat', system-ui, sans-serif"
            className={selected ? 'sel-text' : undefined}
          >
            {s.text || '…'}
          </text>
        </g>
      );
  }
}

/** Miniatura no interactiva de un dibujo. */
export function CourtThumb({ drawing, label, className = '' }: { drawing?: Drawing; label: string; className?: string }) {
  return <Court drawing={drawing} label={label} className={`court-thumb ${className}`} />;
}
