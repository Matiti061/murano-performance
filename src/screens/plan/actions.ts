import { useCallback } from 'react';
import { useTeam } from '../../data/store';
import { findSlot, findYear, newDoc, newYearDoc, weekInfo } from '../../data/club';
import { atSlot } from '../../data/schedule';
import type { DocKind, PlanDoc } from '../../data/types';
import { navigate } from '../../lib/router';
import { deepClone, uid } from '../../lib/util';
import { useApp } from '../../data/store';
import { setFresh } from '../../data/fresh';

/** Copia el contenido de una planificación a otra (sin fechas ni evaluación). */
export function copyContent(src: PlanDoc, dst: PlanDoc): PlanDoc {
  return {
    ...dst,
    cells: deepClone(src.cells),
    rows: deepClone(src.rows),
    draw: deepClone(src.draw),
    obj: deepClone(src.obj),
    annualObj: src.annualObj ? deepClone(src.annualObj) : dst.annualObj,
    tStart: src.tStart || dst.tStart,
    tEnd: src.tEnd || dst.tEnd,
    place: src.place || dst.place,
    coach: src.coach || dst.coach,
  };
}

/** Acciones comunes: abrir o crear una planificación en su lugar de la jerarquía. */
export function usePlanActions() {
  const { docs, category, save, me, team, isMine } = useTeam();
  const { account } = useApp();
  const coach = me.name || account?.name || '';

  const templates = useCallback((kind: DocKind) => docs.filter((p) => p.tpl && !p.trash && p.kind === kind), [docs]);

  const create = useCallback(
    (kind: DocKind, ym: string, w = 0, d = -1, tplId?: string) => {
      let p = kind === 'year' ? newYearDoc(category, ym.slice(0, 4), coach) : newDoc(docs, kind, category, ym, w, d, coach, team.schedule);
      const tpl = tplId ? docs.find((x) => x.id === tplId) : undefined;
      // La hora del horario del club manda sobre la que traía la plantilla
      if (tpl) p = atSlot(copyContent(tpl, p), team.schedule);
      p.createdBy = account?.uid;
      // Una sesión en blanco se guarda recién cuando se escribe algo en ella
      if (kind === 'session' && !tpl) setFresh(team.id, p);
      else save('docs', p);
      navigate(`p/${p.id}`);
      return p;
    },
    [docs, category, coach, save, account?.uid, team.id, team.schedule],
  );

  /** Si ya existe, la abre; si no, la crea. Devuelve 'tpl' si hay plantillas para elegir. */
  const openOrCreate = useCallback(
    (kind: DocKind, ym: string, w = 0, d = -1): 'opened' | 'created' | 'tpl' => {
      const found = kind === 'year' ? findYear(docs, category, ym.slice(0, 4)) : findSlot(docs, kind, category, ym, w, d);
      if (found) {
        navigate(`p/${found.id}`);
        return 'opened';
      }
      if (templates(kind).length) return 'tpl';
      create(kind, ym, w, d);
      return 'created';
    },
    [docs, category, templates, create],
  );

  /** Copia una planificación a otro lugar, como borrador y con las fechas del destino. */
  const copyTo = useCallback(
    (src: PlanDoc, cat: string, ym: string, w = 0, d = -1) => {
      const fresh = newDoc(cat === src.category ? docs : [], src.kind, cat, ym, w, d, src.coach, team.schedule);
      const n: PlanDoc = {
        ...atSlot(copyContent(src, fresh), team.schedule),
        name: fresh.name,
        date: fresh.date,
        createdBy: account?.uid,
        ...(isMine(src) ? {} : { coach }),
      };
      save('docs', n);
      navigate(`p/${n.id}`);
      return n;
    },
    [docs, save, account?.uid, isMine, coach, team.schedule],
  );

  /** Repite una sesión en otra fecha. Si ese día ya tiene una, no copia nada y la devuelve. */
  const repeatOn = useCallback(
    (src: PlanDoc, date: string): PlanDoc | null => {
      const [y, m, d] = date.split('-').map(Number);
      const w = weekInfo(new Date(y, m - 1, d));
      const busy = findSlot(docs, 'session', src.category, w.ym, w.n, w.weekday);
      if (!busy) copyTo(src, src.category, w.ym, w.n, w.weekday);
      return busy;
    },
    [docs, copyTo],
  );

  const saveAsTemplate = useCallback(
    (p: PlanDoc) => {
      const c: PlanDoc = {
        ...deepClone(p),
        id: uid(),
        createdBy: account?.uid,
        tpl: true,
        name: `Plantilla · ${p.name || 'Planificación'}`,
        month: '',
        week: 0,
        day: -1,
        date: '',
        status: 'borrador',
        comments: [],
        eval: undefined,
        trash: 0,
      };
      save('docs', c);
      return c;
    },
    [save, account?.uid],
  );

  return { create, openOrCreate, templates, saveAsTemplate, copyTo, repeatOn };
}
