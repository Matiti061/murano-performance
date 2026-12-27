import { useMemo, useState } from 'react';
import { ClipboardList, Plus } from 'lucide-react';
import { useTeam } from '../../data/store';
import { gpOf } from '../../data/gameplan';
import type { Match, PlanDoc } from '../../data/types';
import { Button } from '../../components/ui';
import { navigate } from '../../lib/router';
import { todayISO } from '../../lib/util';
import { HomeFrame } from '../HomeFrame';
import { fmtDate } from '../stats/Stats';
import { resultOf } from './common';
import { NewMatchDialog } from './NewMatch';

/** Partidos: la preparación de cada partido. La estadística de DataVolley tiene su propia sección. */
export function MatchesScreen() {
  const { docs, matches, category } = useTeam();
  const [creating, setCreating] = useState(false);
  const plans = useMemo(() => docs.filter((p) => p.kind === 'match' && !p.trash).sort((a, b) => b.date.localeCompare(a.date) || b.tStart.localeCompare(a.tStart)), [docs]);
  const today = todayISO();
  const next = plans.filter((p) => p.date >= today && !resultOf(p, matches)).reverse();
  const played = plans.filter((p) => !next.includes(p));

  return (
    <HomeFrame section="partidos">
      <div className="calbar">
        <h1 className="caltit">Partidos · {category}</h1>
        <Button variant="accent" icon={Plus} style={{ marginLeft: 'auto' }} onClick={() => setCreating(true)} disabled={!category}>
          Plan de juego
        </Button>
      </div>
      {!plans.length && (
        <div className="dcard" style={{ maxWidth: 640 }}>
          <h3>Prepara tu próximo partido</h3>
          <p className="dmeta">
            <b>Antes:</b> crea un plan de juego con tu ficha, las rotaciones del rival y sus atacantes. <b>Durante:</b> ábrelo en el celular con «En la cancha».{' '}
            <b>Después:</b> marca qué se cumplió y qué hay que entrenar.
          </p>
          <div className="dbtns">
            <Button variant="accent" icon={Plus} onClick={() => setCreating(true)} disabled={!category}>
              Crear el primer plan
            </Button>
          </div>
        </div>
      )}
      <List title="Próximos" plans={next} matches={matches} />
      <List title="Jugados" plans={played} matches={matches} />
      <NewMatchDialog open={creating} onClose={() => setCreating(false)} />
    </HomeFrame>
  );
}

function List({ title, plans, matches }: { title: string; plans: PlanDoc[]; matches: Match[] }) {
  if (!plans.length) return null;
  return (
    <>
      <h3 className="hsec">{title}</h3>
      <div className="hgrid">
        {plans.map((p) => (
          <PlanCard key={p.id} p={p} matches={matches} />
        ))}
      </div>
    </>
  );
}

function PlanCard({ p, matches }: { p: PlanDoc; matches: Match[] }) {
  const gp = gpOf(p);
  const res = resultOf(p, matches);
  return (
    <button type="button" className="hcard" onClick={() => navigate(`partidos/plan/${p.id}`)}>
      <span className="hc-tags">
        <span className="hc-cat">{fmtDate(p.date)}</span>
        {res && <span className={`chip ${res.won === undefined ? '' : res.won ? 'ok' : 'bad'}`}>{res.text}</span>}
      </span>
      <b className="hc-name">{p.name}</b>
      <span className="hc-meta">{[p.tStart, gp.place, gp.event].filter(Boolean).join(' · ')}</span>
      <span className="hc-foot">
        <ClipboardList size={14} aria-hidden style={{ display: 'inline', verticalAlign: '-2px' }} /> Plan de juego
      </span>
    </button>
  );
}
