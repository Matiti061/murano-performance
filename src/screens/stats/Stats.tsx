import { useMemo, useRef, useState } from 'react';
import { BarChart3, FileUp, Trash2, Volleyball } from 'lucide-react';
import { useApp, useTeam } from '../../data/store';
import { decodeDvw, parseDvw, parseScout, playerStats, pct, setsWon, attEff, recPos, type DvData, type Side } from '../../data/dvw';
import type { Match } from '../../data/types';
import { ActionMenu, MenuButton, type Menu } from '../../components/ActionMenu';
import { Button, EmptyState } from '../../components/ui';
import { Modal } from '../../components/Modal';
import { useFeedback } from '../../components/feedback';
import { navigate } from '../../lib/router';
import { uid } from '../../lib/util';
import { HomeFrame } from '../HomeFrame';
import { playerWords } from '../../data/club';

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

/** Estadística: partidos importados de DataVolley (.dvw) y acumulado del equipo. */
export function StatsScreen() {
  const { matches, category, remove } = useTeam();
  const { confirm, toast } = useFeedback();
  const [preview, setPreview] = useState<{ dv: DvData; file: string } | null>(null);
  const [tab, setTab] = useState<'partidos' | 'acumulado'>('partidos');
  const [menu, setMenu] = useState<Menu | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const list = useMemo(() => [...matches].sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt), [matches]);

  const readFile = async (f: File) => {
    try {
      const dv = parseDvw(decodeDvw(await f.arrayBuffer()));
      setPreview({ dv, file: f.name });
    } catch {
      toast('No se pudo leer el archivo. Tiene que ser un .dvw exportado desde DataVolley.', 'error');
    }
  };

  const drop = async (m: Match) => {
    if (await confirm({ title: 'Eliminar partido', text: `Se borra la estadística de «${m.dv.teams[0].name} vs ${m.dv.teams[1].name}». El archivo original no se toca.`, confirmLabel: 'Eliminar', danger: true })) {
      remove('matches', m.id);
      toast('Partido eliminado', 'success');
    }
  };

  return (
    <HomeFrame
      section="estadistica"
      title="Estadística"
      sub={category}
      actions={
        list.length > 0 && (
          <Button variant="accent" icon={FileUp} onClick={() => fileRef.current?.click()} disabled={!category}>
            Importar .dvw
          </Button>
        )
      }
    >
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) void readFile(f);
        }}
      >
        {list.length > 0 && (
          <div className="gtabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'partidos'} onClick={() => setTab('partidos')}>
              Partidos
            </button>
            <button type="button" role="tab" aria-selected={tab === 'acumulado'} onClick={() => setTab('acumulado')}>
              Acumulado del equipo
            </button>
          </div>
        )}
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
        {!list.length ? (
          <EmptyState
            icon={BarChart3}
            title="Importa tu primer partido"
            text={
              <>
                Usa el archivo <b>.dvw</b> de un partido scouteado en DataVolley, VolleyStation o Click&amp;Scout. La app calcula puntos, saque, recepción, ataque, bloqueo,
                side-out y break por rotación. Queda guardado en la categoría para todo el cuerpo técnico.
              </>
            }
            action={
              <Button variant="accent" icon={FileUp} onClick={() => fileRef.current?.click()} disabled={!category}>
                Importar .dvw
              </Button>
            }
          />
        ) : tab === 'partidos' ? (
          <div className="hgrid">
            {list.map((m) => (
              <MatchCard
                key={m.id}
                m={m}
                onMenu={() =>
                  setMenu({
                    title: `${m.dv.teams[0].name} vs ${m.dv.teams[1].name}`,
                    items: [{ icon: Trash2, title: 'Eliminar', text: 'Borra la estadística de este partido', danger: true, run: () => void drop(m) }],
                  })
                }
              />
            ))}
          </div>
        ) : (
          <Accumulated matches={list} />
        )}
      </div>
      <ActionMenu menu={menu} onClose={() => setMenu(null)} />

      <ImportPreview preview={preview} onClose={() => setPreview(null)} />
    </HomeFrame>
  );
}

function MatchCard({ m, onMenu }: { m: Match; onMenu: () => void }) {
  const parsed = useMemo(() => parseScout(m.dv.scout), [m.dv.scout]);
  const [h, v] = setsWon(m.dv, parsed);
  const ours = sideOf(m);
  const result = ours === null ? '' : (ours === 0 ? h > v : v > h) ? 'Ganado' : h === v ? '' : 'Perdido';
  return (
    <div className="hcw">
      <button type="button" className="hcard" onClick={() => navigate(`estadistica/${m.id}`)}>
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
      <MenuButton label={`${m.dv.teams[0].name} vs ${m.dv.teams[1].name}`} onClick={onMenu} />
    </div>
  );
}

function ImportPreview({ preview, onClose }: { preview: { dv: DvData; file: string } | null; onClose: () => void }) {
  const { category, matches, save, team } = useTeam();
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
  if (!preview) return null;
  const { dv } = preview;
  const parsed = parseScout(dv.scout);
  const [h, v] = setsWon(dv, parsed);
  const sel = ours ?? guess;
  const date = dvDateISO(dv.date);
  const dup = matches.find((m) => m.date === date && m.dv.teams[0].name === dv.teams[0].name && m.dv.teams[1].name === dv.teams[1].name && m.dv.scout.length === dv.scout.length);

  const ok = () => {
    const m: Match = { id: uid(), category, file: preview.file, date, ours: sel, dv, createdAt: Date.now(), createdBy: account?.uid, updatedAt: Date.now() };
    save('matches', m);
    toast('Partido importado', 'success');
    setOurs(null);
    onClose();
    navigate(`estadistica/${m.id}`);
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
      {dup && <p className="mwarn">Este partido parece estar ya importado ({fmtDate(dup.date)}). Si lo guardas, quedará repetido.</p>}
    </Modal>
  );
}

/** Totales de la temporada del equipo del club (por jugador). */
function Accumulated({ matches }: { matches: Match[] }) {
  const { category } = useTeam();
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
    return (
      <EmptyState
        icon={BarChart3}
        title="Falta indicar cuál es tu equipo"
        text="Abre un partido y elígelo en «Mi equipo». Aquí se suman los puntos, el saque, la recepción y el ataque de todos esos partidos."
      />
    );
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
                {playerWords(category).One}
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
        Suma los partidos de esta categoría en los que indicaste cuál es tu equipo. Cada {playerWords(category).one} se reconoce por su número y su nombre en el archivo de DataVolley.
      </p>
    </>
  );
}
