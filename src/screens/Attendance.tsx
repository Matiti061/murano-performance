import { useMemo, useState } from 'react';
import { AlertCircle, ClipboardCheck, Users } from 'lucide-react';
import { Button, EmptyState, NumberBadge, PageHeader, Section, Segmented } from '../components/ui';
import { useTeam } from '../data/store';
import { computePlayerStats, liveAttendance, teamAttendancePct } from '../data/stats';
import { weekInfo, playerWords } from '../data/club';
import { usePlanActions } from './plan/actions';
import { STATUSES } from './session/AttendanceSheet';
import { useI18n, type TKey } from '../lib/i18n';
import { navigate } from '../lib/router';
import { addDays, todayISO } from '../lib/util';

type Period = '30' | '90' | 'all';
const MAX_COLUMNS = 16;

export function AttendanceOverview() {
  const { t, fmtDate } = useI18n();
  const { category, players, docs, attendance: all } = useTeam();
  const attendance = useMemo(() => liveAttendance(all, docs), [all, docs]);
  const { create } = usePlanActions();
  const sessions = useMemo(() => docs.filter((p) => p.kind === 'session' && !p.trash && !p.tpl && p.date), [docs]);
  const byDateTime = (a: { date: string; tStart: string }, b: { date: string; tStart: string }) => a.date.localeCompare(b.date) || a.tStart.localeCompare(b.tStart);
  const [period, setPeriod] = useState<Period>('30');
  const today = todayISO();
  const from = period === 'all' ? undefined : addDays(today, -Number(period));

  const roster = useMemo(() => players.filter((p) => p.active).sort((a, b) => (a.number ?? 999) - (b.number ?? 999)), [players]);
  const attBySession = useMemo(() => new Map(attendance.map((a) => [a.sessionId, a])), [attendance]);
  const pastSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.date <= today && (!from || s.date >= from))
        .sort(byDateTime)
        .reverse(),
    [sessions, today, from],
  );
  const columns = pastSessions.slice(0, MAX_COLUMNS);
  const missing = pastSessions.filter((s) => {
    const a = attBySession.get(s.id);
    return !a || Object.keys(a.records).length === 0;
  });
  const periodAtt = useMemo(() => attendance.filter((a) => a.date <= today && (!from || a.date >= from)), [attendance, today, from]);
  const stats = useMemo(() => computePlayerStats(roster, attendance, sessions, { from, to: today }), [roster, attendance, sessions, from, today]);
  const teamPct = teamAttendancePct(periodAtt, new Set(roster.map((p) => p.id)));

  const takeToday = () => {
    const todays = sessions.filter((s) => s.date === today).sort(byDateTime)[0];
    if (todays) navigate(`p/${todays.id}/asistencia`);
    else {
      const w = weekInfo(new Date());
      const s = create('session', w.ym, w.n, w.weekday);
      navigate(`p/${s.id}/asistencia`, { replace: true });
    }
  };

  return (
    <div className="page attendance">
      {/* Planilla de asistencia de la categoría */}
      <PageHeader
        title={t('attendance.title')}
        subtitle={t('attendance.subtitle')}
        actions={
          <Button variant="primary" icon={ClipboardCheck} onClick={takeToday}>
            {t('home.takeAttendance')}
          </Button>
        }
      />

      <div className="toolbar">
        <Segmented
          size="sm"
          label={t('attendance.period')}
          value={period}
          onChange={setPeriod}
          options={[
            { value: '30', label: t('attendance.p30') },
            { value: '90', label: t('attendance.p90') },
            { value: 'all', label: t('attendance.pAll') },
          ]}
        />
      </div>

      {roster.length === 0 ? (
        <EmptyState icon={Users} title={t('attendance.noPlayers')} text={t('attendance.noPlayersText', playerWords(category))} action={<Button onClick={() => navigate('plantel')}>{t('nav.roster')}</Button>} />
      ) : !pastSessions.length ? (
        <EmptyState icon={ClipboardCheck} title={t('attendance.noSessions')} text={t('attendance.noSessionsText')} />
      ) : (
        <>
          <div className="att-overview-stats">
            <div className="stat stat-lg">
              <strong className={teamPct == null ? '' : teamPct >= 85 ? 'ok' : teamPct >= 70 ? 'warn' : 'bad'}>{teamPct == null ? '—' : `${teamPct}%`}</strong>
              <span>{t('attendance.teamPct')}</span>
            </div>
            <div className="stat stat-lg">
              <strong>{pastSessions.length - missing.length}</strong>
              <span>{t('attendance.recorded')}</span>
            </div>
            {missing.length > 0 && (
              <a className="missing-card" href={`#/p/${missing[0].id}/asistencia`}>
                <AlertCircle size={18} aria-hidden />
                <span>{t('attendance.missing', { n: missing.length })}</span>
              </a>
            )}
          </div>

          <Section title={t('attendance.matrix')}>
            {columns.length === 0 ? (
              <p className="muted">{t('attendance.noSessions')}</p>
            ) : (
              <div className="matrix-scroll" tabIndex={0} aria-label={t('attendance.matrix')}>
                <table className="matrix">
                  <thead>
                    <tr>
                      <th scope="col" className="sticky-col">
                        {t('roster.name')}
                      </th>
                      <th scope="col">%</th>
                      {columns.map((s) => (
                        <th key={s.id} scope="col">
                          <a href={`#/p/${s.id}/asistencia`} title={s.name}>
                            <span>{fmtDate(s.date, { weekday: 'narrow' })}</span>
                            <strong>{fmtDate(s.date, { day: 'numeric', month: 'numeric' })}</strong>
                          </a>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((p) => {
                      const st = stats.get(p.id);
                      return (
                        <tr key={p.id}>
                          <th scope="row" className="sticky-col">
                            <a href={`#/jugador/${p.id}`}>
                              <NumberBadge value={p.number} />
                              <span>{p.name}</span>
                            </a>
                          </th>
                          <td className={`pct ${st?.pct == null ? '' : st.pct >= 85 ? 'ok' : st.pct >= 70 ? 'warn' : 'bad'}`}>{st?.pct == null ? '—' : `${st.pct}%`}</td>
                          {columns.map((s) => {
                            const status = attBySession.get(s.id)?.records[p.id]?.status;
                            return (
                              <td key={s.id}>
                                {status ? (
                                  <span className={`status-dot status-${status}`} title={t(`status.${status}` as TKey)}>
                                    {t(`status.${status}.short` as TKey)}
                                  </span>
                                ) : (
                                  <span className="cell-empty" aria-label={t('attendance.unmarked')}>
                                    ·
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {columns.length > 0 && (
              <dl className="status-legend">
                {STATUSES.map((s) => (
                  <div key={s}>
                    <dt className={`status-dot status-${s}`}>{t(`status.${s}.short` as TKey)}</dt>
                    <dd>{t(`status.${s}` as TKey)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
