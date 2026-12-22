import { useMemo, useState, type ReactNode } from 'react';
import { useTeam } from '../data/store';
import { MESES, rango, todayLabel, weekInfo, hasContent, cap } from '../data/club';
import { navigate } from '../lib/router';
import { Button } from '../components/ui';
import { SECTIONS } from '../components/Shell';
import { GuideDialog, guideSeen, markGuideSeen } from './Guide';
import { MyDataDialog } from './MyData';
import { NewPlanDialog } from './plan/NewPlan';
import { ImportDialog } from './ImportDialog';

/** Barra "Semana X de Y" con el avance del mes. */
export function WeekProgress() {
  const w = weekInfo(new Date());
  return (
    <section className="prog no-print" aria-label="Semana actual">
      <div className="pt">
        <b>
          Semana {w.n} de {w.total}
        </b>{' '}
        · {cap(MESES[w.month])} {w.year}
        <span>
          {rango(w)} · hoy {todayLabel(w.today)}
        </span>
      </div>
      <ol className="pl">
        {Array.from({ length: w.total }, (_, i) => i + 1).map((i) => (
          <li key={i} className={i < w.n ? 'done' : i === w.n ? 'now' : ''} aria-current={i === w.n ? 'step' : undefined}>
            Semana {i}
            {i === w.n ? ' · estás aquí' : ''}
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Marco del inicio: semana actual, encabezado, aviso de la guía y pestañas.
 * `top` se muestra entre el encabezado y las pestañas (estadísticas y dashboard).
 */
export function HomeFrame({ section, top, children }: { section: string; top?: ReactNode; children: ReactNode }) {
  const { docs, myCats } = useTeam();
  const [guide, setGuide] = useState(false);
  const [me, setMe] = useState(false);
  const [imp, setImp] = useState(false);
  const [newMonth, setNewMonth] = useState(false);
  const [banner, setBanner] = useState(!guideSeen());
  const done = useMemo(() => docs.filter((p) => !p.trash && !p.tpl && hasContent(p)).length, [docs]);
  void done;

  return (
    <>
      <WeekProgress />
      <div className="hhead">
        <div>
          <h1>Inicio</h1>
          <p>Tus planificaciones de entrenamiento en un solo lugar.</p>
        </div>
        <div className="hbtns">
          <Button className="desk-only" onClick={() => setGuide(true)}>
            Guía
          </Button>
          <Button className="desk-only" onClick={() => setMe(true)}>
            Mis datos
          </Button>
          <Button className="desk-only" onClick={() => setImp(true)}>
            Importar
          </Button>
          <Button variant="accent" onClick={() => setNewMonth(true)} disabled={!myCats.length}>
            + Nueva planificación mensual
          </Button>
        </div>
      </div>
      {banner && (
        <div className="gbanner">
          <div>
            <b>¿Primera vez aquí?</b>
            <span>Mira la guía de 1 minuto para entender qué escribir en cada espacio.</span>
          </div>
          <div className="gb">
            <Button
              variant="accent"
              onClick={() => {
                setBanner(false);
                setGuide(true);
              }}
            >
              Ver guía
            </Button>
            <Button
              onClick={() => {
                markGuideSeen();
                setBanner(false);
              }}
            >
              Ahora no
            </Button>
          </div>
        </div>
      )}
      {!myCats.length && (
        <div className="mwarn">
          No tienes categorías asignadas. Pídele a la dirección técnica que te las asigne para poder crear planificaciones.
        </div>
      )}
      {top}
      <div className="htabs desk" role="tablist" aria-label="Secciones">
        {SECTIONS.map((s) => (
          <button
            key={s.path}
            type="button"
            role="tab"
            className="htab"
            aria-selected={s.path === section}
            onClick={() => navigate(s.path)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {children}
      <GuideDialog open={guide} onClose={() => setGuide(false)} />
      <MyDataDialog open={me} onClose={() => setMe(false)} />
      <ImportDialog open={imp} onClose={() => setImp(false)} />
      <NewPlanDialog kind={newMonth ? 'month' : null} onClose={() => setNewMonth(false)} />
    </>
  );
}
