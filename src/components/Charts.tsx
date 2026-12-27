import { useEffect, useRef } from 'react';

export interface BarRow {
  label: string;
  /** Largo de la barra, de 0 a 100 */
  pct: number;
  /** Valor escrito al lado: la barra nunca va sin su número */
  text: string;
  color?: string;
  title?: string;
}

/** Barras horizontales con el nombre completo y el valor a la vista. `wide`: la barra va debajo del nombre. */
export function Bars({ rows, wide }: { rows: BarRow[]; wide?: boolean }) {
  return (
    <div className={`bars ${wide ? 'wide' : ''}`}>
      {rows.map((r) => (
        <div key={r.label} title={r.title ?? `${r.label}: ${r.text}`}>
          <span>{r.label}</span>
          <i aria-hidden>
            <b style={{ width: `${Math.min(100, Math.max(0, r.pct))}%`, background: r.color }} />
          </i>
          <em>{r.text}</em>
        </div>
      ))}
    </div>
  );
}

export interface ColRow {
  label: string;
  /** Un valor por serie; null si no hay dato */
  values: (number | null)[];
}

const num = (n: number) => n.toLocaleString('es-CL');

/** Columnas por semana con su número encima. Si no caben, se desliza y parte por lo más nuevo. */
export function WeekCols({ rows, series }: { rows: ColRow[]; series: { name: string; color: string }[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values.map((v) => v ?? 0)));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current) box.current.scrollLeft = box.current.scrollWidth;
  }, [rows.length]);
  return (
    <>
      {series.length > 1 && (
        <div className="colkey">
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} aria-hidden />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <div className="cols" ref={box}>
        {rows.map((r) => (
          <div key={r.label} className={r.values.some((v) => v) ? '' : 'none'} title={`${r.label}: ${series.map((s, i) => `${s.name.toLowerCase()} ${r.values[i] === null ? 'sin dato' : num(r.values[i]!)}`).join(' · ')}`}>
            <div>
              {r.values.map((v, i) => (
                <span key={series[i].name} style={{ '--h': (v ?? 0) / max } as React.CSSProperties}>
                  {Boolean(v) && (
                    <>
                      <small>{num(v!)}</small>
                      <i style={{ background: series[i].color }} aria-hidden />
                    </>
                  )}
                </span>
              ))}
            </div>
            <small>{r.label}</small>
          </div>
        ))}
      </div>
    </>
  );
}
