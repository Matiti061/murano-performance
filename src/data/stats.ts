import type { Attendance, AttendanceStatus, ID, PlanDoc, Player } from './types';
import { dayMins } from './club';

/** Minutos planificados de una sesión (suma de la tabla). */
export function sessionMinutes(s: Pick<PlanDoc, 'cells'>): number {
  return dayMins(s.cells).total;
}

export const PRESENT: AttendanceStatus[] = ['P', 'L', 'I'];

export interface PlayerStats {
  total: number;
  counts: Record<AttendanceStatus, number>;
  /** 0-100, o null si no hay registros */
  pct: number | null;
  avgRpe: number | null;
  /** Carga acumulada (RPE × minutos de sesión) */
  load: number;
  /** Últimos estados, del más reciente al más antiguo */
  recent: { date: string; status: AttendanceStatus; sessionId: ID }[];
}

export function emptyCounts(): Record<AttendanceStatus, number> {
  return { P: 0, L: 0, A: 0, E: 0, I: 0 };
}

export function computePlayerStats(
  players: Player[],
  attendance: Attendance[],
  sessions: PlanDoc[],
  range?: { from?: string; to?: string },
): Map<ID, PlayerStats> {
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const out = new Map<ID, PlayerStats>();
  for (const p of players) out.set(p.id, { total: 0, counts: emptyCounts(), pct: null, avgRpe: null, load: 0, recent: [] });

  const rpeSum = new Map<ID, { total: number; n: number }>();
  const sorted = [...attendance]
    .filter((a) => (!range?.from || a.date >= range.from) && (!range?.to || a.date <= range.to))
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const a of sorted) {
    const ses = sessionById.get(a.sessionId);
    const minutes = ses?.eval?.real || (ses ? sessionMinutes(ses) : 0) || a.minutes || 0;
    for (const [pid, rec] of Object.entries(a.records)) {
      const st = out.get(pid);
      if (!st || !rec?.status) continue;
      st.total++;
      st.counts[rec.status]++;
      if (st.recent.length < 12) st.recent.push({ date: a.date, status: rec.status, sessionId: a.sessionId });
      if (rec.rpe && PRESENT.includes(rec.status)) {
        st.load += rec.rpe * minutes;
        const r = rpeSum.get(pid) ?? { total: 0, n: 0 };
        r.total += rec.rpe;
        r.n++;
        rpeSum.set(pid, r);
      }
    }
  }
  for (const [pid, st] of out) {
    if (st.total > 0) st.pct = Math.round((100 * (st.counts.P + st.counts.L + st.counts.I)) / st.total);
    const r = rpeSum.get(pid);
    if (r && r.n) st.avgRpe = Math.round((r.total / r.n) * 10) / 10;
  }
  return out;
}

/** % de asistencia del equipo en un conjunto de registros. */
export function teamAttendancePct(attendance: Attendance[], activeIds: Set<ID>): number | null {
  let present = 0;
  let total = 0;
  for (const a of attendance) {
    for (const [pid, rec] of Object.entries(a.records)) {
      if (!activeIds.has(pid) || !rec?.status) continue;
      total++;
      if (PRESENT.includes(rec.status)) present++;
    }
  }
  return total ? Math.round((100 * present) / total) : null;
}

export function attendanceSummary(a: Attendance | undefined, playerIds: ID[]) {
  const counts = emptyCounts();
  let marked = 0;
  for (const id of playerIds) {
    const st = a?.records[id]?.status;
    if (st) {
      counts[st]++;
      marked++;
    }
  }
  return { counts, marked, present: counts.P + counts.L + counts.I };
}
