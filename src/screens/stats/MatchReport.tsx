import { useMemo, useState } from 'react';
import { ArrowLeft, ClipboardList, Printer } from 'lucide-react';
import { useTeam } from '../../data/store';
import {
  attackByCombo,
  attackByZone,
  attEff,
  EV_LABEL,
  evalDistribution,
  parseScout,
  pct,
  playerStats,
  recPerf,
  recPos,
  ROLE_LABEL,
  scoreFlow,
  setsWon,
  teamSummary,
  type Ev,
  type Line,
  type PlayerStats,
  type Side,
  type Skill,
} from '../../data/dvw';
import type { Match, PlanDoc } from '../../data/types';
import { Button, Spinner } from '../../components/ui';
import { navigate } from '../../lib/router';
import { printWith } from '../../lib/print';
import { NotFound } from '../NotFound';
import { fmtDate, sideOf } from './Stats';

type Tab = 'resumen' | 'jugadores' | 'rotaciones' | 'ataque' | 'marcador';

export function MatchReport({ id }: { id: string }) {
  const { matches, docs, loaded, save } = useTeam();
  const m = matches.find((x) => x.id === id);
  if (!m && !loaded) return <Spinner />;
  if (!m) return <NotFound />;
  const plan = docs.find((p) => p.kind === 'match' && !p.trash && p.gp?.matchId === m.id);
  return <Report key={m.id} m={m} plan={plan} onOurs={(ours) => save('matches', { ...m, ours })} />;
}

function Report({ m, plan, onOurs }: { m: Match; plan?: PlanDoc; onOurs: (o: Match['ours']) => void }) {
  const parsed = useMemo(() => parseScout(m.dv.scout), [m.dv.scout]);
  const ours = sideOf(m);
  const [tab, setTab] = useState<Tab>('resumen');
  const [side, setSide] = useState<Side>(ours ?? 0);
  const [h, v] = setsWon(m.dv, parsed);
  const stats = useMemo(() => [playerStats(m.dv, parsed, 0), playerStats(m.dv, parsed, 1)] as const, [m.dv, parsed]);
  const sums = useMemo(() => [teamSummary(parsed, 0, stats[0].team), teamSummary(parsed, 1, stats[1].team)] as const, [parsed, stats]);
  const names = [m.dv.teams[0].name, m.dv.teams[1].name] as const;

  return (
    <div className="match">
      <nav className="hcrumb no-print" aria-label="Ruta">
        <button type="button" onClick={() => navigate('partidos')}>
          <ArrowLeft size={14} aria-hidden style={{ display: 'inline', verticalAlign: '-2px' }} /> Partidos
        </button>
        <span>›</span>
        <button type="button" aria-current="page">
          {names[0]} vs {names[1]}
        </button>
      </nav>

      <div className="print-head print-only">
        <img src={`${import.meta.env.BASE_URL}brand/logo-full.png`} alt="" />
        <div>
          <b>Murano Performance</b>
          <span>Estadística del partido · DataVolley</span>
        </div>
      </div>

      <section className="mhead">
        <div className={`mteam ${ours === 0 ? 'ours' : ''}`}>
          <small>Local</small>
          <b>{names[0]}</b>
        </div>
        <div className="mscore">
          <b>
            {h} – {v}
          </b>
          <span>{sums[0].bySet.map((s) => `${s.home}-${s.vis}`).join(' · ')}</span>
        </div>
        <div className={`mteam r ${ours === 1 ? 'ours' : ''}`}>
          <small>Visita</small>
          <b>{names[1]}</b>
        </div>
        <p className="mmeta">
          {fmtDate(m.date)}
          {m.dv.time ? ` · ${m.dv.time}` : ''}
          {m.dv.league ? ` · ${m.dv.league}` : ''}
          {m.dv.phase ? ` · ${m.dv.phase}` : ''}
        </p>
      </section>

      {plan && (
        <Button className="no-print" size="sm" icon={ClipboardList} style={{ marginTop: 12 }} onClick={() => navigate(`partidos/plan/${plan.id}`)}>
          Ver el plan de juego
        </Button>
      )}

      <div className="bar no-print">
        <div className="tabs" role="tablist">
          {(
            [
              ['resumen', 'Resumen'],
              ['jugadores', 'Jugadores'],
              ['rotaciones', 'Rotaciones'],
              ['ataque', 'Ataque y saque'],
              ['marcador', 'Marcador'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <label className="small muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            Mi equipo
            <select className="input" style={{ width: 'auto', minHeight: 34 }} value={m.ours} onChange={(e) => onOurs(e.target.value as Match['ours'])}>
              <option value="">Ninguno</option>
              <option value="home">{names[0]}</option>
              <option value="visiting">{names[1]}</option>
            </select>
          </label>
          <Button size="sm" icon={Printer} onClick={() => printWith('landscape')}>
            Imprimir
          </Button>
        </div>
      </div>

      {tab !== 'resumen' && tab !== 'marcador' && (
        <div className="gtabs no-print" role="tablist" aria-label="Equipo">
          {([0, 1] as const).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={side === s} onClick={() => setSide(s)}>
              {names[s]}
            </button>
          ))}
        </div>
      )}

      {tab === 'resumen' && <Summary names={names} stats={[stats[0].team, stats[1].team]} sums={sums} parsedSkill={(s, sk) => evalDistribution(parsed, s, sk)} />}
      {tab === 'jugadores' && <PlayersTable players={stats[side].players} team={stats[side].team} name={names[side]} />}
      {tab === 'rotaciones' && <Rotations sum={sums[side]} name={names[side]} />}
      {tab === 'ataque' && <Attack parsed={parsed} side={side} />}
      {tab === 'marcador' && <ScoreFlow flow={scoreFlow(parsed)} names={names} />}

      <p className="hint" style={{ marginTop: 14 }}>
        Archivo: {m.file}. Eficacia de ataque = (puntos − errores − bloqueados) / total. Recepción positiva = (# y +) / total; perfecta = # / total. Side-out = rallies
        ganados al recibir; break = rallies ganados al sacar. Las rotaciones se numeran por la posición del armador (P1 = armador en zona 1).
      </p>
    </div>
  );
}

// ---------------- Resumen ----------------

function Summary({
  names,
  stats,
  sums,
  parsedSkill,
}: {
  names: readonly [string, string];
  stats: [PlayerStats, PlayerStats];
  sums: readonly [ReturnType<typeof teamSummary>, ReturnType<typeof teamSummary>];
  parsedSkill: (s: Side, sk: Skill) => Record<Ev, number>;
}) {
  const f = (n: number | null, suffix = '%') => (n === null ? '–' : `${n}${suffix}`);
  const rows: [string, (s: Side) => string | number, boolean?][] = [
    ['Puntos ganados', (s) => sums[s].points, true],
    ['Puntos de ataque', (s) => stats[s].att.pts],
    ['Puntos de bloqueo', (s) => stats[s].blk.pts],
    ['Aces', (s) => stats[s].serve.pts],
    ['Errores del rival (puntos regalados)', (s) => sums[s].oppErrors],
    ['Saques (errores)', (s) => `${stats[s].serve.tot} (${stats[s].serve.err})`],
    ['Recepción positiva', (s) => f(recPos(stats[s].rec)), true],
    ['Recepción perfecta', (s) => f(recPerf(stats[s].rec))],
    ['Ataque: % de puntos', (s) => f(pct(stats[s].att.pts, stats[s].att.tot)), true],
    ['Ataque: eficacia', (s) => f(attEff(stats[s].att)), true],
    ['Ataques (err · bloq.)', (s) => `${stats[s].att.tot} (${stats[s].att.err} · ${stats[s].att.slash})`],
    ['Side-out', (s) => f(pct(sums[s].sideOut.won, sums[s].sideOut.tot)), true],
    ['Break point', (s) => f(pct(sums[s].breakPt.won, sums[s].breakPt.tot)), true],
  ];
  return (
    <>
      <div className="stab-wrap">
        <table className="stab cmp">
          <thead>
            <tr>
              <th className="l">Indicador</th>
              <th>{names[0]}</th>
              <th>{names[1]}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, get, strong]) => (
              <tr key={label} className={strong ? 'b' : ''}>
                <td className="l">{label}</td>
                <td>{get(0)}</td>
                <td>{get(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ang" style={{ marginTop: 12 }}>
        {(['R', 'S', 'A'] as const).map((sk) => (
          <div key={sk} className="anc">
            <h3>{sk === 'R' ? 'Recepción' : sk === 'S' ? 'Saque' : 'Ataque'} por evaluación</h3>
            <EvBars a={parsedSkill(0, sk)} b={parsedSkill(1, sk)} names={names} skill={sk} />
          </div>
        ))}
      </div>
    </>
  );
}

const EV_ORDER: Ev[] = ['#', '+', '!', '-', '/', '='];
const EV_COLOR: Record<Ev, string> = { '#': 'var(--s-tac)', '+': '#6cb08f', '!': '#9aabbd', '-': '#e0a02d', '/': '#c2561a', '=': 'var(--s-com)' };

function evName(sk: Skill, e: Ev) {
  if (sk === 'A' && e === '#') return 'Punto';
  if (sk === 'A' && e === '/') return 'Bloqueado';
  if (sk === 'S' && e === '#') return 'Ace';
  return EV_LABEL[e];
}

function EvBars({ a, b, names, skill }: { a: Record<Ev, number>; b: Record<Ev, number>; names: readonly [string, string]; skill: Skill }) {
  return (
    <>
      {[a, b].map((d, i) => {
        const tot = EV_ORDER.reduce((s, e) => s + d[e], 0);
        return (
          <div key={i} style={{ marginBottom: 10 }}>
            <div className="small" style={{ marginBottom: 4 }}>
              <b>{names[i]}</b> <span className="muted">· {tot}</span>
            </div>
            <div className="evstack" aria-label={`Distribución de ${names[i]}`}>
              {EV_ORDER.map((e) => (d[e] ? <i key={e} style={{ flex: d[e], background: EV_COLOR[e] }} title={`${evName(skill, e)}: ${d[e]}`} /> : null))}
            </div>
          </div>
        );
      })}
      <div className="evlg">
        {EV_ORDER.map((e) => (
          <span key={e}>
            <i style={{ background: EV_COLOR[e] }} />
            {e} {evName(skill, e)}
          </span>
        ))}
      </div>
    </>
  );
}

// ---------------- Jugadores ----------------

function PlayersTable({ players, team, name }: { players: PlayerStats[]; team: PlayerStats; name: string }) {
  const row = (p: PlayerStats, total = false) => (
    <tr key={total ? 'total' : `${p.number}`} className={total ? 'tot' : ''}>
      <td className="l">{total ? '' : p.number}</td>
      <td className="l nm">
        {total ? 'Total equipo' : p.name}
        {!total && p.role && <small> {ROLE_LABEL[p.role] ?? ''}</small>}
      </td>
      <td>{total ? '' : p.sets || ''}</td>
      <td className="b">{p.points || ''}</td>
      <td>{p.serve.tot || ''}</td>
      <td>{p.serve.err || ''}</td>
      <td>{p.serve.pts || ''}</td>
      <td>{p.rec.tot || ''}</td>
      <td>{p.rec.err || ''}</td>
      <td>{recPos(p.rec) ?? ''}</td>
      <td>{recPerf(p.rec) ?? ''}</td>
      <td>{p.att.tot || ''}</td>
      <td>{p.att.err || ''}</td>
      <td>{p.att.slash || ''}</td>
      <td>{p.att.pts || ''}</td>
      <td>{pct(p.att.pts, p.att.tot) ?? ''}</td>
      <td>{attEff(p.att) ?? ''}</td>
      <td>{p.blk.pts || ''}</td>
      <td>{p.dig.tot || ''}</td>
    </tr>
  );
  return (
    <div className="stab-wrap">
      <table className="stab">
        <caption className="sr-only">Estadística por jugador de {name}</caption>
        <thead>
          <tr>
            <th colSpan={2} className="l">
              {name}
            </th>
            <th>Sets</th>
            <th>Pts</th>
            <th colSpan={3}>Saque</th>
            <th colSpan={4}>Recepción</th>
            <th colSpan={6}>Ataque</th>
            <th>Bloq.</th>
            <th>Def.</th>
          </tr>
          <tr className="sub">
            <th className="l">N°</th>
            <th className="l">Jugador</th>
            <th />
            <th />
            <th>Tot</th>
            <th>Err</th>
            <th>Pts</th>
            <th>Tot</th>
            <th>Err</th>
            <th>Pos%</th>
            <th>Perf%</th>
            <th>Tot</th>
            <th>Err</th>
            <th>Blo</th>
            <th>Pts</th>
            <th>Pts%</th>
            <th>Ef%</th>
            <th>Pts</th>
            <th>Tot</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => row(p))}
          {row(team, true)}
        </tbody>
      </table>
    </div>
  );
}

// ---------------- Rotaciones ----------------

function Rotations({ sum, name }: { sum: ReturnType<typeof teamSummary>; name: string }) {
  return (
    <div className="ang">
      <div className="anc">
        <h3>Side-out por rotación · {name}</h3>
        {sum.byRotation.map((r) => {
          const p = pct(r.soWon, r.soTot);
          return (
            <div key={r.rot} className="anr">
              <span>P{r.rot}</span>
              <i style={{ width: `${Math.round(((p ?? 0) / 100) * 52)}%`, background: 'var(--s-tec)' }} />
              <em>{p === null ? '–' : `${p}% (${r.soWon}/${r.soTot})`}</em>
            </div>
          );
        })}
        <p className="hint">
          Total: {pct(sum.sideOut.won, sum.sideOut.tot) ?? '–'}% ({sum.sideOut.won}/{sum.sideOut.tot})
        </p>
      </div>
      <div className="anc">
        <h3>Break point por rotación · {name}</h3>
        {sum.byRotation.map((r) => {
          const p = pct(r.bpWon, r.bpTot);
          return (
            <div key={r.rot} className="anr">
              <span>P{r.rot}</span>
              <i style={{ width: `${Math.round(((p ?? 0) / 100) * 52)}%`, background: 'var(--accent)' }} />
              <em>{p === null ? '–' : `${p}% (${r.bpWon}/${r.bpTot})`}</em>
            </div>
          );
        })}
        <p className="hint">
          Total: {pct(sum.breakPt.won, sum.breakPt.tot) ?? '–'}% ({sum.breakPt.won}/{sum.breakPt.tot})
        </p>
      </div>
    </div>
  );
}

// ---------------- Ataque y saque ----------------

/** Zonas de DataVolley: adelante 4-3-2, al medio 7-8-9, atrás 5-6-1. */
const ZONES = [4, 3, 2, 7, 8, 9, 5, 6, 1];

function ZoneGrid({ data, title, mode }: { data: Map<number, Line>; title: string; mode: 'attack' | 'serve' }) {
  const max = Math.max(1, ...[...data.values()].map((l) => l.tot));
  return (
    <div className="anc">
      <h3>{title}</h3>
      <div className="zgrid">
        {ZONES.map((z) => {
          const l = data.get(z);
          return (
            <div key={z} className="zcell" style={{ background: l ? `color-mix(in srgb, var(--sky) ${Math.round((l.tot / max) * 45) + 5}%, var(--surface))` : undefined }}>
              <small>Z{z}</small>
              {l ? (
                <>
                  <b>{l.tot}</b>
                  <span>{mode === 'attack' ? `${pct(l.pts, l.tot)}% pts · ef ${attEff(l)}%` : `${l.pts} ace · ${l.err} err`}</span>
                </>
              ) : (
                <span className="muted">–</span>
              )}
            </div>
          );
        })}
      </div>
      <p className="hint">{mode === 'attack' ? 'Zona desde donde se ataca (la red arriba).' : 'Zona de destino del saque en la cancha rival (la red arriba).'}</p>
    </div>
  );
}

function Attack({ parsed, side }: { parsed: ReturnType<typeof parseScout>; side: Side }) {
  const byZone = attackByZone(parsed, side);
  const combos = attackByCombo(parsed, side).slice(0, 12);
  const serveZones = new Map<number, Line>();
  for (const a of parsed.actions) {
    if (a.side !== side || a.skill !== 'S' || a.ez === null) continue;
    const l = serveZones.get(a.ez) ?? { tot: 0, err: 0, pts: 0, pos: 0, slash: 0 };
    l.tot++;
    if (a.ev === '#') l.pts++;
    if (a.ev === '=') l.err++;
    serveZones.set(a.ez, l);
  }
  return (
    <div className="ang">
      <ZoneGrid data={byZone} title="Ataque por zona" mode="attack" />
      <ZoneGrid data={serveZones} title="Saque por zona de destino" mode="serve" />
      <div className="anc">
        <h3>Combinaciones de ataque más usadas</h3>
        {combos.length ? (
          <table className="anrt">
            <thead>
              <tr>
                <th>Código</th>
                <th>Tot</th>
                <th>Pts</th>
                <th>Err</th>
                <th>Blo</th>
                <th>Ef%</th>
              </tr>
            </thead>
            <tbody>
              {combos.map(([c, l]) => (
                <tr key={c}>
                  <td>
                    <b>{c}</b>
                  </td>
                  <td>{l.tot}</td>
                  <td>{l.pts}</td>
                  <td>{l.err}</td>
                  <td>{l.slash}</td>
                  <td>{attEff(l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="hint">El archivo no trae códigos de combinación.</p>
        )}
      </div>
    </div>
  );
}

// ---------------- Marcador ----------------

function ScoreFlow({ flow, names }: { flow: ReturnType<typeof scoreFlow>; names: readonly [string, string] }) {
  return (
    <div className="ang">
      {flow.map(([set, pts]) => {
        const last = pts[pts.length - 1];
        const diffs = [0, ...pts.map((p) => p.home - p.vis)];
        const max = Math.max(3, ...diffs.map(Math.abs));
        const W = 300;
        const H = 120;
        const x = (i: number) => (i / Math.max(1, diffs.length - 1)) * W;
        const y = (d: number) => H / 2 - (d / max) * (H / 2 - 6);
        let runH = 0;
        let runV = 0;
        let best: [number, number] = [0, 0];
        let prev: number | null = null;
        let run = 0;
        for (const p of pts) {
          run = p.won === prev ? run + 1 : 1;
          prev = p.won;
          if (p.won === 0) runH = Math.max(runH, run);
          else runV = Math.max(runV, run);
        }
        best = [runH, runV];
        return (
          <div key={set} className="anc">
            <h3>
              Set {set} · {last.home}-{last.vis}
            </h3>
            <svg viewBox={`0 0 ${W} ${H}`} className="flow" role="img" aria-label={`Evolución del set ${set}`}>
              <line x1={0} y1={H / 2} x2={W} y2={H / 2} className="axis" />
              <polyline points={diffs.map((d, i) => `${x(i)},${y(d)}`).join(' ')} fill="none" stroke="var(--navy)" strokeWidth={2} />
              <text x={4} y={12} className="lbl">
                {names[0]} arriba
              </text>
              <text x={4} y={H - 4} className="lbl">
                {names[1]} arriba
              </text>
            </svg>
            <p className="hint">
              Racha más larga: {names[0]} {best[0]} · {names[1]} {best[1]}
            </p>
          </div>
        );
      })}
    </div>
  );
}
