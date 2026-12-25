import { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardList, FileUp, Plus, Trash2, Volleyball } from 'lucide-react';
import { useApp, useTeam } from '../../data/store';
import { decodeDvw, parseDvw, parseScout, playerStats, pct, setsWon, attEff, recPos, type DvData, type Side } from '../../data/dvw';
import { gpOf } from '../../data/gameplan';
import type { Match, PlanDoc } from '../../data/types';
import { Button } from '../../components/ui';
import { Modal } from '../../components/Modal';
import { useFeedback } from '../../components/feedback';
import { navigate } from '../../lib/router';
import { todayISO, uid } from '../../lib/util';
import { HomeFrame } from '../HomeFrame';
import { linkedMatch, resultOf } from '../matches/common';
import { NewMatchDialog } from '../matches/NewMatch';

/** Fecha del .dvw (dd/mm/aaaa, mm/dd/aaaa o aaaa/mm/dd) en formato ISO. */
export function dvDateISO(raw: string): string {
  const m = /^(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4})/.exec(raw.trim());
  if (!m) return '';
  let [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let y: number;
  let mo: number;
  let d: number;
  if (m[1].length === 4) [y, mo, d] = [a, b, c];
  else {
    if (c < 100) c += 2000;
    y = c;
    if (a > 12) [d, mo] = [a, b];
    else if (b > 12) [mo, d] = [a, b];
    else [d, mo] = [a, b];
  }
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const fmtDate = (iso: string) => (iso ? new Date(`${iso}T00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha');
export const sideOf = (m: Match): Side | null => (m.ours === 'home' ? 0 : m.ours === 'visiting' ? 1 : null);

/** Partidos: planes de juego, estadística importada de DataVolley (.dvw) y acumulado del equipo. */
export function StatsScreen() {
  const { docs, matches, category, remove } = useTeam();
  const { confirm, toast } = useFeedback();
  const [preview, setPreview] = useState<{ dv: DvData; file: string } | null>(null);
  const [tab, setTab] = useState<'partidos' | 'acumulado'>('partidos');
  const [creating, setCreating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const list = useMemo(() => [...matches].sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt), [matches]);
  const plans = useMemo(() => docs.filter((p) => p.kind === 'match' && !p.trash).sort((a, b) => b.date.localeCompare(a.date) || b.tStart.localeCompare(a.tStart)), [docs]);
  const today = todayISO();
  const next = plans.filter((p) => p.date >= today && !resultOf(p, matches)).reverse();
  // Jugados: los planes y los partidos importados que no tienen plan, del más nuevo al más antiguo
  const used = new Set(plans.map((p) => gpOf(p).matchId));
  const played = [
    ...plans.filter((p) => !next.includes(p)).map((p) => ({ id: p.id, date: p.date, plan: p, m: undefined as Match | undefined })),
    ...list.filter((m) => !used.has(m.id)).map((m) => ({ id: m.id, date: m.date, plan: undefined as PlanDoc | undefined, m })),
  ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const removeMatch = async (m: Match) => {
    if (await confirm({ title: 'Eliminar partido', text: `Se borra la estadística de «${m.dv.teams[0].name} vs ${m.dv.teams[1].name}». El archivo original no se toca.`, confirmLabel: 'Eliminar', danger: true })) {
      remove('matches', m.id);
      toast('Partido eliminado', 'success');
    }
  };

  const readFile = async (f: File) => {
    try {
      const dv = parseDvw(decodeDvw(await f.arrayBuffer()));
      setPreview({ dv, file: f.name });
    } catch {
      toast('No se pudo leer el archivo. Tiene que ser un .dvw exportado desde DataVolley.', 'error');
    }
  };

  return (
    <HomeFrame section="partidos">
      <div
        className="calbar"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) void readFile(f);
        }}
      >
        <b className="caltit">Partidos · {category}</b>
        <div className="gtabs" role="tablist" style={{ margin: 0 }}>
          <button type="button" role="tab" aria-selected={tab === 'partidos'} onClick={() => setTab('partidos')}>
            Partidos
          </button>
          <button type="button" role="tab" aria-selected={tab === 'acumulado'} onClick={() => setTab('acumulado')}>
            Acumulado del equipo
          </button>
        </div>
        <Button variant="accent" icon={Plus} style={{ marginLeft: 'auto' }} onClick={() => setCreating(true)} disabled={!category}>
          Plan de juego
        </Button>
        <Button icon={FileUp} onClick={() => fileRef.current?.click()} disabled={!category} title="Archivo .dvw de DataVolley">
          Importar estadística
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".dvw,.DVW,text/plain"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void readFile(f);
          }}
        />
      </div>

      {tab === 'partidos' ? (
        !list.length && !plans.length ? (
          <div className="dcard" style={{ maxWidth: 640 }}>
            <h3>Cómo funciona</h3>
            <p className="dmeta">
              <b>Antes:</b> crea un plan de juego con tu ficha, las rotaciones del rival y sus atacantes. <b>Durante:</b> ábrelo en el celular con «En la cancha».{' '}
              <b>Después:</b> marca qué se cumplió y qué hay que entrenar.
            </p>
            <p className="dmeta">
              Si tienes la estadística, importa el archivo <b>.dvw</b> de un partido scouteado en DataVolley (o en apps compatibles, como VolleyStation o Click&amp;Scout). La app calcula
              puntos, saque, recepción, ataque, bloqueo, side-out y break por rotación, ataques por zona y la evolución del marcador. El partido queda guardado
              en la categoría para todo el cuerpo técnico.
            </p>
            <div className="dbtns">
              <Button variant="accent" icon={Plus} onClick={() => setCreating(true)} disabled={!category}>
                Crear el primer plan
              </Button>
              <Button icon={FileUp} onClick={() => fileRef.current?.click()} disabled={!category}>
                Importar estadística
              </Button>
            </div>
          </div>
        ) : (
          <>
            {next.length > 0 && (
              <>
                <h3 className="hsec">Próximos</h3>
                <div className="hgrid">
                  {next.map((p) => (
                    <PlanCard key={p.id} p={p} matches={matches} />
                  ))}
                </div>
              </>
            )}
            {played.length > 0 && (
              <>
                <h3 className="hsec">Jugados</h3>
                <div className="hgrid">
                  {played.map((x) => (x.plan ? <PlanCard key={x.id} p={x.plan} matches={matches} /> : <MatchCard key={x.id} m={x.m!} onDelete={() => void removeMatch(x.m!)} />))}
                </div>
              </>
            )}
          </>
        )
      ) : (
        <Accumulated matches={list} />
      )}

      <ImportPreview preview={preview} onClose={() => setPreview(null)} />
      <NewMatchDialog open={creating} onClose={() => setCreating(false)} />
    </HomeFrame>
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
        <ClipboardList size={14} aria-hidden style={{ display: 'inline', verticalAlign: '-2px' }} /> Plan de juego{linkedMatch(p, matches) ? ' y estadística' : ''}
      </span>
    </button>
  );
}

function MatchCard({ m, onDelete }: { m: Match; onDelete: () => void }) {
  const parsed = useMemo(() => parseScout(m.dv.scout), [m.dv.scout]);
  const [h, v] = setsWon(m.dv, parsed);
  const ours = sideOf(m);
  const result = ours === null ? '' : (ours === 0 ? h > v : v > h) ? 'Ganado' : h === v ? '' : 'Perdido';
  return (
    <div className="hcw">
      <button type="button" className="hcard" onClick={() => navigate(`partidos/datos/${m.id}`)}>
        <span className="hc-tags">
          <span className="hc-cat">{fmtDate(m.date)}</span>
          {result && <span className={`chip ${result === 'Ganado' ? 'ok' : 'bad'}`}>{result}</span>}
        </span>
        <b className="hc-name">
          <span style={{ fontWeight: ours === 0 ? 800 : 600 }}>{m.dv.teams[0].name}</span> {h} – {v}{' '}
          <span style={{ fontWeight: ours === 1 ? 800 : 600 }}>{m.dv.teams[1].name}</span>
        </b>
        <span className="hc-meta">
          {m.dv.sets.map((s) => s.final).join(' · ') || `${parsed.rallies.length} rallies`}
        </span>
        <span className="hc-foot">{[m.dv.league, m.dv.phase].filter(Boolean).join(' · ') || m.file}</span>
      </button>
      <button type="button" className="hcdel" onClick={onDelete} aria-label="Eliminar partido" title="Eliminar">
        <Trash2 size={16} aria-hidden />
      </button>
    </div>
  );
}

function ImportPreview({ preview, onClose }: { preview: { dv: DvData; file: string } | null; onClose: () => void }) {
  const { category, docs, matches, save, team, canEdit } = useTeam();
  const { account } = useApp();
  const { toast } = useFeedback();
  const guess: Match['ours'] = useMemo(() => {
    if (!preview) return '';
    const word = (team.name.split(/\s+/)[0] || 'murano').toLowerCase();
    const has = (n: string) => n.toLowerCase().includes(word) || /murano/i.test(n);
    if (has(preview.dv.teams[0].name)) return 'home';
    if (has(preview.dv.teams[1].name)) return 'visiting';
    return '';
  }, [preview, team.name]);
  const [ours, setOurs] = useState<Match['ours'] | null>(null);
  const [join, setJoin] = useState<string | null>(null);
  useEffect(() => setJoin(null), [preview]);
  if (!preview) return null;
  const { dv } = preview;
  const parsed = parseScout(dv.scout);
  const [h, v] = setsWon(dv, parsed);
  const sel = ours ?? guess;
  const date = dvDateISO(dv.date);
  const dup = matches.find((m) => m.date === date && m.dv.teams[0].name === dv.teams[0].name && m.dv.teams[1].name === dv.teams[1].name && m.dv.scout.length === dv.scout.length);

  // Planes sin estadística: si hay uno de ese día, se propone unirlo
  const free = docs.filter((p) => p.kind === 'match' && !p.trash && canEdit(p) && !linkedMatch(p, matches)).sort((a, b) => b.date.localeCompare(a.date));
  const sameDay = free.filter((p) => date && p.date === date);
  const joinId = join ?? (sameDay.length === 1 ? sameDay[0].id : '');

  const ok = () => {
    const m: Match = { id: uid(), category, file: preview.file, date, ours: sel, dv, createdAt: Date.now(), createdBy: account?.uid, updatedAt: Date.now() };
    save('matches', m);
    const plan = free.find((p) => p.id === joinId);
    if (plan) save('docs', { ...plan, gp: { ...gpOf(plan), matchId: m.id } });
    toast('Partido importado', 'success');
    setOurs(null);
    onClose();
    navigate(`partidos/datos/${m.id}`);
  };

  const homeStats = playerStats(dv, parsed, 0).team;
  const visStats = playerStats(dv, parsed, 1).team;

  return (
    <Modal
      open
      onClose={() => {
        setOurs(null);
        onClose();
      }}
      title="Importar partido"
      footer={
        <>
          <Button
            onClick={() => {
              setOurs(null);
              onClose();
            }}
          >
            Cancelar
          </Button>
          <Button variant="accent" icon={Volleyball} onClick={ok}>
            Guardar en {category}
          </Button>
        </>
      }
    >
      <p className="hint">{preview.file}</p>
      <div className="ank" style={{ marginTop: 10 }}>
        <div>
          <small>Local</small>
          <b style={{ fontSize: 17 }}>{dv.teams[0].name}</b>
        </div>
        <div>
          <small>Resultado</small>
          <b>
            {h} – {v}
          </b>
        </div>
        <div>
          <small>Visita</small>
          <b style={{ fontSize: 17 }}>{dv.teams[1].name}</b>
        </div>
      </div>
      <p className="small">
        {fmtDate(date)}
        {dv.league ? ` · ${dv.league}` : ''} · {dv.sets.map((s) => s.final).join(' · ')} · {parsed.actions.length} acciones · {parsed.rallies.length} rallies
      </p>
      <p className="small muted">
        Ataque {pct(homeStats.att.pts, homeStats.att.tot) ?? '–'}% vs {pct(visStats.att.pts, visStats.att.tot) ?? '–'}% · Eficacia {attEff(homeStats.att) ?? '–'}% vs{' '}
        {attEff(visStats.att) ?? '–'}% · Recepción positiva {recPos(homeStats.rec) ?? '–'}% vs {recPos(visStats.rec) ?? '–'}%
      </p>
      <fieldset className="fld" style={{ border: 0, padding: 0, marginTop: 12 }}>
        <legend style={{ marginBottom: 6, fontWeight: 600, color: 'var(--text)' }}>¿Cuál es tu equipo?</legend>
        {(
          [
            ['home', dv.teams[0].name],
            ['visiting', dv.teams[1].name],
            ['', 'Ninguno (partido de otros equipos)'],
          ] as const
        ).map(([val, label]) => (
          <label key={val || 'none'} className="ckone">
            <input type="radio" name="ours" checked={sel === val} onChange={() => setOurs(val)} /> {label}
          </label>
        ))}
      </fieldset>
      {free.length > 0 && (
        <label className="fld" style={{ marginTop: 12 }}>
          Unir a un plan de juego
          <select value={joinId} onChange={(e) => setJoin(e.target.value)}>
            <option value="">No unir</option>
            {free.map((p) => (
              <option key={p.id} value={p.id}>
                {fmtDate(p.date)} · {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {dup && <p className="mwarn">Este partido parece estar ya importado ({fmtDate(dup.date)}). Si lo guardas, quedará repetido.</p>}
    </Modal>
  );
}

/** Totales de la temporada del equipo del club (por jugador). */
function Accumulated({ matches }: { matches: Match[] }) {
  const ours = matches.filter((m) => m.ours);
  const rows = useMemo(() => {
    const map = new Map<string, { number: number | null; name: string; matches: number; sets: number; pts: number; sTot: number; sErr: number; sPts: number; rTot: number; rErr: number; rPos: number; rPerf: number; aTot: number; aErr: number; aBlo: number; aPts: number; bPts: number }>();
    for (const m of ours) {
      const side = sideOf(m)!;
      const { players } = playerStats(m.dv, parseScout(m.dv.scout), side);
      for (const p of players) {
        const key = `${p.number}|${p.name}`;
        const r = map.get(key) ?? { number: p.number, name: p.name, matches: 0, sets: 0, pts: 0, sTot: 0, sErr: 0, sPts: 0, rTot: 0, rErr: 0, rPos: 0, rPerf: 0, aTot: 0, aErr: 0, aBlo: 0, aPts: 0, bPts: 0 };
        r.matches++;
        r.sets += p.sets;
        r.pts += p.points;
        r.sTot += p.serve.tot;
        r.sErr += p.serve.err;
        r.sPts += p.serve.pts;
        r.rTot += p.rec.tot;
        r.rErr += p.rec.err;
        r.rPos += p.rec.pos;
        r.rPerf += p.rec.pts;
        r.aTot += p.att.tot;
        r.aErr += p.att.err;
        r.aBlo += p.att.slash;
        r.aPts += p.att.pts;
        r.bPts += p.blk.pts;
        map.set(key, r);
      }
    }
    return [...map.values()].sort((a, b) => b.pts - a.pts);
  }, [ours]);

  if (!ours.length)
    return <p className="hint">Para ver el acumulado, importa partidos e indica cuál es tu equipo en cada uno.</p>;
  const won = ours.filter((m) => {
    const [h, v] = setsWon(m.dv, parseScout(m.dv.scout));
    return m.ours === 'home' ? h > v : v > h;
  }).length;

  return (
    <>
      <div className="ank">
        <div>
          <small>Partidos</small>
          <b>{ours.length}</b>
        </div>
        <div>
          <small>Ganados</small>
          <b>{won}</b>
        </div>
        <div>
          <small>Perdidos</small>
          <b>{ours.length - won}</b>
        </div>
      </div>
      <div className="stab-wrap">
        <table className="stab">
          <thead>
            <tr>
              <th colSpan={2} className="l">
                Jugador
              </th>
              <th>PJ</th>
              <th>Sets</th>
              <th>Pts</th>
              <th colSpan={3}>Saque</th>
              <th colSpan={4}>Recepción</th>
              <th colSpan={5}>Ataque</th>
              <th>Bloq.</th>
            </tr>
            <tr className="sub">
              <th className="l">N°</th>
              <th className="l">Nombre</th>
              <th />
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
              <th>Ef%</th>
              <th>Pts</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.number}|${r.name}`}>
                <td className="l">{r.number ?? ''}</td>
                <td className="l nm">{r.name}</td>
                <td>{r.matches}</td>
                <td>{r.sets}</td>
                <td className="b">{r.pts}</td>
                <td>{r.sTot || ''}</td>
                <td>{r.sErr || ''}</td>
                <td>{r.sPts || ''}</td>
                <td>{r.rTot || ''}</td>
                <td>{r.rErr || ''}</td>
                <td>{pct(r.rPos, r.rTot) ?? ''}</td>
                <td>{pct(r.rPerf, r.rTot) ?? ''}</td>
                <td>{r.aTot || ''}</td>
                <td>{r.aErr || ''}</td>
                <td>{r.aBlo || ''}</td>
                <td>{r.aPts || ''}</td>
                <td>{pct(r.aPts - r.aErr - r.aBlo, r.aTot) ?? ''}</td>
                <td>{r.bPts || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint" style={{ marginTop: 8 }}>
        Suma los partidos de esta categoría en los que indicaste cuál es tu equipo. Cada jugadora se reconoce por su número y su nombre en el archivo de DataVolley.
      </p>
    </>
  );
}
