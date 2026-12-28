import { useMemo, useState } from 'react';
import { ChevronRight, UserPlus, Users } from 'lucide-react';
import { Button, EmptyState, NumberBadge, PageHeader, Segmented } from '../components/ui';
import { useFeedback } from '../components/feedback';
import { useTeam } from '../data/store';
import { computePlayerStats, liveAttendance } from '../data/stats';
import type { Position } from '../data/types';
import { POSITIONS } from '../data/templates';
import { useI18n, type TKey } from '../lib/i18n';
import { PlayerDialog } from './roster/PlayerDialog';
import { playerWords } from '../data/club';

export function Roster() {
  const { t } = useI18n();
  const { category, players, attendance, docs: sessions, save, saveMany, loaded } = useTeam();
  const { toast } = useFeedback();
  const pw = playerWords(category);
  const [filter, setFilter] = useState<'active' | 'inactive'>('active');
  const [sortBy, setSortBy] = useState<'number' | 'position'>('number');
  const [adding, setAdding] = useState(false);

  const stats = useMemo(() => computePlayerStats(players, liveAttendance(attendance, sessions), sessions), [players, attendance, sessions]);
  const list = useMemo(() => {
    const posIndex = (p: Position) => POSITIONS.indexOf(p);
    return players
      .filter((p) => (filter === 'active' ? p.active : !p.active))
      .sort((a, b) =>
        sortBy === 'position'
          ? posIndex(a.position) - posIndex(b.position) || (a.number ?? 999) - (b.number ?? 999)
          : (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name),
      );
  }, [players, filter, sortBy]);
  const inactiveCount = players.filter((p) => !p.active).length;

  const byPosition = useMemo(() => {
    const counts: Partial<Record<Position, number>> = {};
    for (const p of players) if (p.active) counts[p.position] = (counts[p.position] || 0) + 1;
    return counts;
  }, [players]);

  return (
    <div className="page roster">
      <PageHeader
        title={t('roster.title')}
        subtitle={t('roster.subtitle', { n: players.filter((p) => p.active).length, ...pw })}
        actions={
          <Button variant="primary" icon={UserPlus} onClick={() => setAdding(true)}>
            {t('roster.add', pw)}
          </Button>
        }
      />

      {players.length > 0 && (
        <div className="position-summary">
          {POSITIONS.filter((p) => byPosition[p]).map((p) => (
            <span key={p} className="pill">
              {t(`pos.${p}` as TKey)} <strong>{byPosition[p]}</strong>
            </span>
          ))}
        </div>
      )}

      {players.length > 0 && (
        <div className="toolbar">
          {inactiveCount > 0 && (
            <Segmented
              size="sm"
              label={t('roster.filter')}
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'active', label: t('roster.activeList') },
                { value: 'inactive', label: t('roster.inactiveList', { n: inactiveCount }) },
              ]}
            />
          )}
          <Segmented
            size="sm"
            label={t('roster.sort')}
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: 'number', label: t('roster.byNumber') },
              { value: 'position', label: t('roster.byPosition') },
            ]}
          />
        </div>
      )}

      {!loaded ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : players.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t('roster.empty')}
          text={t('roster.emptyText', pw)}
          action={
            <Button variant="primary" icon={UserPlus} onClick={() => setAdding(true)}>
              {t('roster.add', pw)}
            </Button>
          }
        />
      ) : (
        <ul className="player-list">
          {list.map((p) => {
            const st = stats.get(p.id);
            const pct = st?.pct;
            return (
              <li key={p.id}>
                <a href={`#/jugador/${p.id}`} className="player-row">
                  <NumberBadge value={p.number} />
                  <span className="player-main">
                    <strong>{p.name}</strong>
                    <span className="muted small">{t(`pos.${p.position}` as TKey)}</span>
                  </span>
                  <span className="player-att" aria-label={pct == null ? t('roster.noData') : t('roster.attPct', { pct })}>
                    {pct == null ? (
                      <span className="muted small">—</span>
                    ) : (
                      <>
                        <span className="meter" aria-hidden>
                          <span style={{ width: `${pct}%` }} className={pct >= 85 ? 'ok' : pct >= 70 ? 'warn' : 'bad'} />
                        </span>
                        <strong>{pct}%</strong>
                      </>
                    )}
                  </span>
                  <ChevronRight size={18} className="muted" aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
      )}

      <PlayerDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSave={(p) => {
          save('players', p);
          setAdding(false);
          toast(t('roster.added', { name: p.name }));
        }}
        onSaveMany={(list) => {
          saveMany('players', list);
          setAdding(false);
          toast(t('roster.addedMany', { n: list.length, ...pw }));
        }}
      />
    </div>
  );
}
