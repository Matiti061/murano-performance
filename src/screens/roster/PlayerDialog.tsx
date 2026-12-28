import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '../../components/Modal';
import { Button, Field, Segmented, Switch, TextArea, TextField } from '../../components/ui';
import type { Player, Position } from '../../data/types';
import { POSITIONS } from '../../data/templates';
import { useI18n, type TKey } from '../../lib/i18n';
import { uid } from '../../lib/util';
import { useTeam } from '../../data/store';
import { playerWords } from '../../data/club';
import { plain } from '../../data/surveyNames';

export function PlayerDialog({
  open,
  player,
  onClose,
  onSave,
  onSaveMany,
}: {
  open: boolean;
  player?: Player;
  onClose: () => void;
  onSave: (p: Player) => void;
  onSaveMany?: (p: Player[]) => void;
}) {
  const { t } = useI18n();
  const { category, players } = useTeam();
  const [mode, setMode] = useState<'one' | 'many'>('one');
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [position, setPosition] = useState<Position>('NA');
  const [birthYear, setBirthYear] = useState('');
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);
  const [bulk, setBulk] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode('one');
    setName(player?.name ?? '');
    setNumber(player?.number !== undefined ? String(player.number) : '');
    setPosition(player?.position ?? 'NA');
    setBirthYear(player?.birthYear ? String(player.birthYear) : '');
    setNotes(player?.notes ?? '');
    setActive(player?.active ?? true);
    setBulk('');
  }, [open, player]);

  const lines = bulk
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(\d{1,2})[\s.\-–)]+(.+)$/);
      return m ? { number: Number(m[1]), name: m[2].trim() } : { number: undefined, name: line };
    })
    .map((x) => ({ ...x, name: x.name.replace(/\s+/g, ' ') }));
  const known = new Set(players.map((p) => plain(p.name)));
  const repeated: string[] = [];
  const parsedBulk = lines.filter((x) => {
    const k = plain(x.name);
    if (known.has(k)) {
      repeated.push(x.name);
      return false;
    }
    known.add(k);
    return true;
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'many') {
      if (!parsedBulk.length || !onSaveMany) return;
      onSaveMany(
        parsedBulk.map((x) => ({ id: uid(), category, name: x.name.slice(0, 80), number: x.number, position: 'NA', active: true, updatedAt: Date.now() })),
      );
      return;
    }
    if (!name.trim()) return;
    const n = number.trim() === '' ? undefined : Math.max(0, Math.min(99, Math.round(Number(number))));
    const by = birthYear.trim() === '' ? undefined : Math.round(Number(birthYear));
    onSave({
      id: player?.id ?? uid(),
      category: player?.category || category,
      name: name.trim(),
      number: Number.isFinite(n) ? n : undefined,
      position,
      birthYear: by && by > 1900 && by < 2100 ? by : undefined,
      notes: notes.trim() || undefined,
      active,
      updatedAt: Date.now(),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={player ? t('roster.edit', playerWords(category)) : t('roster.add', playerWords(category))}
      guard="auto"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" type="submit" form="player-form" disabled={mode === 'one' ? !name.trim() : parsedBulk.length === 0}>
            {mode === 'many' ? t('roster.addMany', { n: parsedBulk.length }) : t('common.save')}
          </Button>
        </>
      }
    >
      <form id="player-form" className="stack" onSubmit={submit}>
        {!player && onSaveMany && (
          <Segmented
            label={t('roster.addMode')}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'one', label: t('roster.one') },
              { value: 'many', label: t('roster.many') },
            ]}
          />
        )}
        {mode === 'many' ? (
          <>
            <TextArea label={t('roster.bulkLabel')} value={bulk} onChange={setBulk} rows={8} placeholder={'1 Ana García\n7 Lucía Pérez\n12 Sofía Díaz'} />
            <p className="muted small">{t('roster.bulkHint')}</p>
            {repeated.length > 0 && <p className="small notice">Ya están y no se repiten: {repeated.join(', ')}</p>}
          </>
        ) : (
          <>
            <div className="row-number-name">
              <TextField label={t('roster.number')} value={number} onChange={(v) => setNumber(v.replace(/\D/g, '').slice(0, 2))} inputMode="numeric" maxLength={2} />
              <TextField label={t('roster.name')} value={name} onChange={setName} autoFocus required maxLength={80} />
            </div>
            <Field label={t('roster.position')}>
              <div className="position-grid" role="radiogroup" aria-label={t('roster.position')}>
                {POSITIONS.map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={position === p} className={`position-btn ${position === p ? 'is-active' : ''}`} onClick={() => setPosition(p)}>
                    {t(`pos.${p}` as TKey)}
                  </button>
                ))}
              </div>
            </Field>
            <TextField label={t('roster.birthYear')} value={birthYear} onChange={(v) => setBirthYear(v.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" maxLength={4} />
            <TextArea label={t('roster.notes')} value={notes} onChange={setNotes} rows={2} maxLength={2000} placeholder={t('roster.notesPh')} />
            {player && <Switch checked={active} onChange={setActive} label={t('roster.active')} />}
          </>
        )}
      </form>
    </Modal>
  );
}
