import { useMemo, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button, NumberBadge, PageHeader, Section } from '../components/ui';
import { useFeedback } from '../components/feedback';
import { useTeam } from '../data/store';
import { computePlayerStats, liveAttendance } from '../data/stats';
import { useI18n, type TKey } from '../lib/i18n';
import { navigate } from '../lib/router';
import { PlayerDialog } from './roster/PlayerDialog';
import { STATUSES } from './session/AttendanceSheet';
import { NotFound } from './NotFound';
import { playerWords } from '../data/club';

export function PlayerDetail({ id }: { id: string }) {
  const { t, fmtDate } = useI18n();
  const { players, attendance, docs: sessions, save, remove, saveMany } = useTeam();
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState(false);
  const player = players.find((p) => p.id === id);
  const stats = useMemo(() => (player ? computePlayerStats([player], liveAttendance(attendance, sessions), sessions).get(player.id) : undefined), [player, attendance, sessions]);

  if (!player || !stats) return <NotFound />;

  const del = async () => {
    const ok = await confirm({ title: t('roster.deleteTitle', { name: player.name }), text: t('roster.deleteText'), confirmLabel: t('common.delete'), danger: true });
    if (!ok) return;
    remove('players', player.id);
    // Limpiar sus registros de asistencia
    const touched = attendance.filter((a) => a.records[player.id]).map((a) => {
      const records = { ...a.records };
      delete records[player.id];
      return { ...a, records };
    });
    if (touched.length) saveMany('attendance', touched);
    toast(t('roster.deleted', playerWords(player.category)));
    navigate('plantel', { replace: true });
  };

  return (
    <div className="page player-detail">
      <PageHeader
        back="plantel"
        eyebrow={t(`pos.${player.position}` as TKey)}
        title={
          <span className="player-title">
            <NumberBadge value={player.number} tone="big" /> {player.name}
          </span>
        }
        subtitle={!player.active ? t('roster.inactive') : player.birthYear ? t('roster.born', { y: player.birthYear }) : undefined}
        actions={
          <Button icon={Pencil} onClick={() => setEditing(true)}>
            {t('common.edit')}
          </Button>
        }
      />

      <div className="detail-grid">
        <Section title={t('nav.attendance')}>
          <div className="big-pct">
            <strong className={stats.pct == null ? '' : stats.pct >= 85 ? 'ok' : stats.pct >= 70 ? 'warn' : 'bad'}>{stats.pct == null ? '—' : `${stats.pct}%`}</strong>
            <span className="muted">{t('player.ofSessions', { n: stats.total })}</span>
          </div>
          <dl className="count-grid">
            {STATUSES.map((s) => (
              <div key={s}>
                <dt>
                  <span className={`status-dot status-${s}`}>{t(`status.${s}.short` as TKey)}</span> {t(`status.${s}` as TKey)}
                </dt>
                <dd>{stats.counts[s]}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title={t('player.load')}>
          <div className="stat-row">
            <div className="stat">
              <strong>{stats.avgRpe ?? '—'}</strong>
              <span>{t('player.avgRpe')}</span>
            </div>
            <div className="stat">
              <strong>{stats.load ? stats.load.toLocaleString() : '—'}</strong>
              <span>{t('player.totalLoad')}</span>
            </div>
          </div>
          <p className="muted small">{t('player.loadHelp')}</p>
        </Section>

        <Section title={t('player.recent')} className="span-2">
          {stats.recent.length === 0 ? (
            <p className="muted">{t('player.noRecords')}</p>
          ) : (
            <ol className="timeline">
              {stats.recent.map((r) => (
                <li key={r.sessionId}>
                  <a href={`#/p/${r.sessionId}/asistencia`}>
                    <span className={`status-dot status-${r.status}`}>{t(`status.${r.status}.short` as TKey)}</span>
                    <span>{fmtDate(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                    <span className="muted small">{t(`status.${r.status}` as TKey)}</span>
                  </a>
                </li>
              ))}
            </ol>
          )}
        </Section>

        {player.notes && (
          <Section title={t('roster.notes')} className="span-2">
            <p className="prewrap">{player.notes}</p>
          </Section>
        )}
      </div>

      <div className="danger-zone">
        <Button variant="ghost" onClick={() => save('players', { ...player, active: !player.active })}>
          {player.active ? t('roster.deactivate') : t('roster.activate')}
        </Button>
        <Button variant="danger" icon={Trash2} onClick={del}>
          {t('common.delete')}
        </Button>
      </div>

      <PlayerDialog
        open={editing}
        player={player}
        onClose={() => setEditing(false)}
        onSave={(p) => {
          save('players', p);
          setEditing(false);
          toast(t('common.saved'));
        }}
      />
    </div>
  );
}
