import { useState, type ReactNode } from 'react';
import { useApp, useTeam } from '../data/store';
import { navigate } from '../lib/router';
import { Button, Spinner } from '../components/ui';
import { SECTIONS } from '../components/Shell';
import { GuideDialog, guideSeen, markGuideSeen } from './Guide';
import { MyDataDialog } from './MyData';
import { HomeBento } from './HomeBento';
import { NewPlanSheet } from './plan/NewPlan';
import { ImportDialog } from './ImportDialog';
import { PendingReviews } from './PendingReviews';

/**
 * Marco de las secciones: pestañas (en el computador) y el contenido.
 * Con `bento` es el inicio: encabezado, tarjetas de acceso y aviso de la guía.
 * En las demás secciones solo va su nombre (`title`, con la categoría en `sub`) y su botón (`actions`).
 */
export function HomeFrame({
  section,
  title,
  sub,
  actions,
  top,
  bento,
  children,
}: {
  section: string;
  title?: string;
  sub?: string;
  actions?: ReactNode;
  top?: ReactNode;
  bento?: boolean;
  children: ReactNode;
}) {
  const { myCats, loaded } = useTeam();
  const [guide, setGuide] = useState(false);
  const [me, setMe] = useState(false);
  const [imp, setImp] = useState(false);
  const [create, setCreate] = useState(false);
  const [banner, setBanner] = useState(!guideSeen());
  const head = (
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
        <Button variant="accent" onClick={() => setCreate(true)} disabled={!myCats.length}>
          + Nueva
        </Button>
      </div>
    </div>
  );

  // Sin categorías, lo que se crea queda sin dueño y nadie lo ve: solo se puede mirar la biblioteca
  if (!myCats.length && section !== 'biblioteca') return loaded ? <NoCategories /> : <Spinner />;

  return (
    <>
      {bento && (
        <section className="hero no-print">
          {head}
          <PendingReviews />
          <HomeBento />
        </section>
      )}
      {bento && banner && (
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
      {title && (
        <div className="sech">
          <h1>
            {title} {sub && <small className="tcat">{sub}</small>}
          </h1>
          {actions}
        </div>
      )}
      {children}
      <GuideDialog open={guide} onClose={() => setGuide(false)} />
      <MyDataDialog open={me} onClose={() => setMe(false)} />
      <ImportDialog open={imp} onClose={() => setImp(false)} />
      <NewPlanSheet open={create} onClose={() => setCreate(false)} />
    </>
  );
}

/** Primera entrada de un entrenador: ya está en el club, pero falta que le asignen sus categorías. */
function NoCategories() {
  const { team, members, staff } = useTeam();
  const { account } = useApp();
  const admins = members.filter((m) => (m.role === 'owner' || m.role === 'admin') && m.uid !== account?.uid).map((m) => m.name);
  return (
    <div className="dcard nocat">
      <h1>{staff ? 'El club no tiene categorías' : 'Falta un paso'}</h1>
      {staff ? (
        <p>Agrega al menos una categoría en Ajustes para empezar a planificar.</p>
      ) : (
        <p>
          Ya eres parte de {team.name}. Ahora un administrador tiene que asignarte tus categorías{admins.length ? <>: escríbele a <b>{admins.join(' o a ')}</b></> : ''}. Cuando lo haga, esta
          pantalla cambia sola.
        </p>
      )}
      <div className="dbtns">
        {staff ? (
          <Button variant="accent" onClick={() => navigate('ajustes')}>
            Ir a Ajustes
          </Button>
        ) : (
          <Button onClick={() => navigate('biblioteca')}>Mientras tanto, ver la biblioteca</Button>
        )}
      </div>
    </div>
  );
}
