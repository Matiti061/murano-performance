import { useMemo, useState } from 'react';
import { CheckCheck, UserPlus, Users } from 'lucide-react';
import { Button, EmptyState, NumberBadge, Switch } from '../../components/ui';
import { useTeam } from '../../data/store';
import { attendanceSummary } from '../../data/stats';
import type { Attendance, AttendanceStatus, PlanDoc } from '../../data/types';
import { sessionMinutes } from '../../data/stats';
import { useI18n, type TKey } from '../../lib/i18n';
import { useEditableDoc, useMedia } from '../../lib/hooks';
import { useFeedback } from '../../components/feedback';
import { playerWords } from '../../data/club';
import { todayISO } from '../../lib/util';
import { navigate } from '../../lib/router';

export const STATUSES: AttendanceStatus[] = ['P', 'L', 'A', 'E', 'I'];

export function AttendanceSheet({ session }: { session: PlanDoc }) {
  const { t } = useI18n();
  const { players, attendance, save } = useTeam();
  const { confirm } = useFeedback();
  const pw = playerWords(session.category);
  // En el celular se ve un renglón por nombre y los estados se abren al tocarlo
  const phone = useMedia('(max-width: 760px)');
  const [open, setOpen] = useState('');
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
  const saved = draft ?? doc;
  const future = session.date > todayISO();

  type Records = Attendance['records'];
  const rest = (records: Records): Records => ({ ...Object.fromEntries(roster.map((p) => [p.id, { status: 'P' as const }])), ...records });
  /** Sin nada guardado, se parte con todos presentes (salvo que la sesión todavía no llegue). */
  const base = (records: Records): Records => (!future && !Object.keys(records).length ? rest(records) : records);

  const none = !Object.keys(saved.records).length;
  const guess = none && !future;
  const a = { ...saved, records: base(saved.records) };
  const summary = attendanceSummary(a, roster.map((p) => p.id));
  const left = roster.length - summary.marked;

  const setStatus = (pid: string, status: AttendanceStatus) => {
    setOpen('');
    update((d) => {
      const records = { ...base(d.records) };
      const cur = records[pid];
      // Tocar de nuevo el estado marcado vuelve a «presente», o a «sin marcar» si la sesión no ha llegado
      if (cur?.status !== status) records[pid] = { ...cur, status };
      else if (future) delete records[pid];
      else records[pid] = { ...cur, status: 'P' };
      return { ...d, records };
    });
  };

  const setRpe = (pid: string, rpe: number | undefined) =>
    update((d) => {
      const records = base(d.records);
      if (!records[pid]) return d;
      return { ...d, records: { ...records, [pid]: { ...records[pid], rpe } } };
    });

  const restPresent = () => update((d) => ({ ...d, records: rest(d.records) }));

  const clear = async () => {
    if (await confirm({ title: t('attendance.clear'), text: t('attendance.clearText'), confirmLabel: t('attendance.clear'), danger: true })) update((d) => ({ ...d, records: {} }));
  };

  if (roster.length === 0)
    return (
      <EmptyState
        icon={Users}
        title={t('attendance.noPlayers')}
        text={t('attendance.noPlayersText', pw)}
        action={
          <Button variant="primary" icon={UserPlus} onClick={() => navigate('plantel')}>
            {t('roster.add', pw)}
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
          {guess && <span className="chip warn">{t('attendance.unsaved')}</span>}
          <span className="att-counts">
            {STATUSES.map((s) =>
              s !== 'P' && summary.counts[s] ? (
                <span key={s} className={`status-dot status-${s}`} title={t(`status.${s}` as TKey)}>
                  {t(`status.${s}.word` as TKey)} {summary.counts[s]}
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
        </div>
      </div>

      {guess ? (
        <div className="att-start">
          <p>
            <b>{t('attendance.startTitle', pw)}</b>
            <span className="muted small">{t('attendance.start')}</span>
          </p>
          <Button variant="accent" icon={CheckCheck} onClick={restPresent}>
            {t('attendance.startSave', pw)}
          </Button>
        </div>
      ) : future ? (
        <p className="muted small att-help">{t('attendance.future')}</p>
      ) : left > 0 ? (
        <div className="att-start">
          <p>{t('attendance.partial', { n: left })}</p>
          <Button variant="accent" icon={CheckCheck} onClick={restPresent}>
            {t('attendance.rest')}
          </Button>
        </div>
      ) : null}
      {!none && (
        <p className="muted small att-saved">
          {!future && !left && <span>{t(phone ? 'attendance.saved' : 'attendance.savedWide')}</span>}
          <button type="button" onClick={() => void clear()}>
            {t('attendance.clear')}
          </button>
        </p>
      )}
      {showRpe && <p className="muted small att-help">{t('attendance.rpeHelp', pw)}</p>}

      <ul className="att-list">
        {roster.map((p) => {
          const rec = a.records[p.id];
          const who = (
            <>
              <NumberBadge value={p.number} />
              <span className="att-who">
                <strong>{p.name}</strong>
                <span className="muted small">{t(`pos.${p.position}` as TKey)}</span>
              </span>
            </>
          );
          const states = (
            <div className={`status-group ${phone ? 'wide' : ''}`} role="radiogroup" aria-label={t('attendance.statusFor', { name: p.name })}>
              {STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={rec?.status === s}
                  className={`status-btn status-${s} ${rec?.status === s ? 'is-active' : ''}`}
                  title={t(`status.${s}` as TKey)}
                  onClick={() => setStatus(p.id, s)}
                >
                  {t(`status.${s}.word` as TKey)}
                </button>
              ))}
            </div>
          );
          return (
            <li key={p.id} className={`att-row ${rec ? `is-${rec.status}` : ''} ${guess ? 'is-guess' : ''}`}>
              {phone ? (
                <button type="button" className="att-tap" aria-expanded={open === p.id} onClick={() => setOpen((x) => (x === p.id ? '' : p.id))}>
                  {who}
                  <span className={`att-pill ${rec ? `status-${rec.status}` : ''}`}>{rec ? t(`status.${rec.status}.word` as TKey) : t('attendance.unmarked')}</span>
                </button>
              ) : (
                <div className="att-player">{who}</div>
              )}
              {!phone && states}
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
              {phone && open === p.id && states}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
