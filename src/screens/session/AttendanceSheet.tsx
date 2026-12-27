import { useMemo, useState } from 'react';
import { CheckCheck, UserPlus, Users } from 'lucide-react';
import { Button, EmptyState, NumberBadge, Switch } from '../../components/ui';
import { useTeam } from '../../data/store';
import { attendanceSummary } from '../../data/stats';
import type { Attendance, AttendanceStatus, PlanDoc } from '../../data/types';
import { sessionMinutes } from '../../data/stats';
import { useI18n, type TKey } from '../../lib/i18n';
import { useEditableDoc } from '../../lib/hooks';
import { navigate } from '../../lib/router';

export const STATUSES: AttendanceStatus[] = ['P', 'L', 'A', 'E', 'I'];

export function AttendanceSheet({ session }: { session: PlanDoc }) {
  const { t } = useI18n();
  const { players, attendance, save } = useTeam();
  const [showRpe, setShowRpe] = useState(() => localStorage.getItem('mv.rpe') === '1');

  const roster = useMemo(
    () => players.filter((p) => p.active).sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name)),
    [players],
  );
  const existing = attendance.find((a) => a.sessionId === session.id);
  const doc = useMemo<Attendance>(
    () => existing ?? { id: session.id, sessionId: session.id, category: session.category, date: session.date, records: {}, updatedAt: 0 },
    [existing, session.id, session.date, session.category],
  );
  const { draft, update } = useEditableDoc(doc, (d) => save('attendance', { ...d, date: session.date, category: session.category, minutes: session.eval?.real || sessionMinutes(session) || undefined }), 300);
  const a = draft ?? doc;
  const summary = attendanceSummary(a, roster.map((p) => p.id));

  const setStatus = (pid: string, status: AttendanceStatus) =>
    update((d) => {
      const cur = d.records[pid];
      const records = { ...d.records };
      if (cur?.status === status) delete records[pid];
      else records[pid] = { ...cur, status };
      return { ...d, records };
    });

  const setRpe = (pid: string, rpe: number | undefined) =>
    update((d) => {
      const cur = d.records[pid];
      if (!cur) return d;
      return { ...d, records: { ...d.records, [pid]: { ...cur, rpe } } };
    });

  const allPresent = () =>
    update((d) => {
      const records = { ...d.records };
      for (const p of roster) if (!records[p.id]) records[p.id] = { status: 'P' };
      return { ...d, records };
    });

  if (roster.length === 0)
    return (
      <EmptyState
        icon={Users}
        title={t('attendance.noPlayers')}
        text={t('attendance.noPlayersText')}
        action={
          <Button variant="primary" icon={UserPlus} onClick={() => navigate('plantel')}>
            {t('roster.add')}
          </Button>
        }
      />
    );

  return (
    <div className="attendance-sheet">
      <div className="att-toolbar">
        <div className="att-summary" aria-live="polite">
          <strong>
            {summary.present}/{roster.length}
          </strong>
          <span>{t('attendance.present')}</span>
          <span className="att-counts">
            {STATUSES.map((s) =>
              summary.counts[s] ? (
                <span key={s} className={`status-dot status-${s}`} title={t(`status.${s}` as TKey)}>
                  {t(`status.${s}.short` as TKey)} {summary.counts[s]}
                </span>
              ) : null,
            )}
          </span>
        </div>
        <div className="att-actions">
          <Switch
            checked={showRpe}
            onChange={(v) => {
              setShowRpe(v);
              localStorage.setItem('mv.rpe', v ? '1' : '0');
            }}
            label={t('attendance.rpe')}
          />
          <Button size="sm" icon={CheckCheck} onClick={allPresent} disabled={summary.marked === roster.length}>
            {t('attendance.allPresent')}
          </Button>
        </div>
      </div>

      <p className="muted small att-help">
        {t('attendance.help')}
        {showRpe && ` ${t('attendance.rpeHelp')}`}
      </p>

      <ul className="att-list">
        {roster.map((p) => {
          const rec = a.records[p.id];
          return (
            <li key={p.id} className={`att-row ${rec ? `is-${rec.status}` : ''}`}>
              <div className="att-player">
                <NumberBadge value={p.number} />
                <div>
                  <strong>{p.name}</strong>
                  <span className="muted small">{t(`pos.${p.position}` as TKey)}</span>
                </div>
              </div>
              <div className="att-controls">
                <div className="status-group" role="radiogroup" aria-label={t('attendance.statusFor', { name: p.name })}>
                  {STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={rec?.status === s}
                      className={`status-btn status-${s} ${rec?.status === s ? 'is-active' : ''}`}
                      title={t(`status.${s}` as TKey)}
                      aria-label={t(`status.${s}` as TKey)}
                      onClick={() => setStatus(p.id, s)}
                    >
                      {t(`status.${s}.short` as TKey)}
                    </button>
                  ))}
                </div>
                {showRpe && (
                  <select
                    className="rpe-select"
                    aria-label={t('attendance.rpeFor', { name: p.name })}
                    value={rec?.rpe ?? ''}
                    disabled={!rec || rec.status === 'A' || rec.status === 'E'}
                    onChange={(e) => setRpe(p.id, e.target.value ? Number(e.target.value) : undefined)}
                  >
                    <option value="">RPE</option>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <dl className="status-legend">
        {STATUSES.map((s) => (
          <div key={s}>
            <dt className={`status-dot status-${s}`}>{t(`status.${s}.short` as TKey)}</dt>
            <dd>{t(`status.${s}` as TKey)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
