import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CloudUpload, FileUp, KeyRound, LogIn, Plus, X } from 'lucide-react';
import { Button, IconButton, TextField } from '../components/ui';
import { LogoFull } from '../components/Logo';
import { DEFAULT_CATEGORIES } from '../data/club';
import { useFeedback } from '../components/feedback';
import { useApp } from '../data/store';
import { importAsNewTeam, parseBackup } from '../data/backup';
import { copyLocalTeam, localTeams } from '../data/migrate';
import type { Team } from '../data/types';
import { useI18n } from '../lib/i18n';
import { errorKey } from '../lib/errors';
import { navigate } from '../lib/router';

export function TeamSetup({ canCancel }: { canCancel: boolean }) {
  const { t } = useI18n();
  const { backend, selectTeam, account, cloudAvailable, switchToCloud } = useApp();
  const { toast } = useFeedback();
  const [name, setName] = useState('Murano Performance');
  const [season, setSeason] = useState(String(new Date().getFullYear()));
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [locals, setLocals] = useState<Team[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const isCloud = backend?.kind === 'cloud';

  useEffect(() => {
    if (isCloud) localTeams().then(setLocals).catch(() => setLocals([]));
  }, [isCloud]);

  const done = (teamId: string) => {
    selectTeam(teamId);
    navigate('', { replace: true });
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!backend || !name.trim()) return;
    setBusy(true);
    try {
      const team = await backend.createTeam({ name: name.trim(), categories: DEFAULT_CATEGORIES, season: season.trim() || undefined });
      toast(t('team.created'));
      done(team.id);
    } catch (err) {
      toast(t(errorKey(err)), 'error');
    } finally {
      setBusy(false);
    }
  };

  const join = async (e: FormEvent) => {
    e.preventDefault();
    if (!backend?.joinTeam || !code.trim()) return;
    setBusy(true);
    try {
      const id = await backend.joinTeam(code);
      toast(t('team.joined'));
      done(id);
    } catch (err) {
      toast(t(errorKey(err)), 'error');
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (file: File) => {
    if (!backend) return;
    setBusy(true);
    try {
      const backup = parseBackup(await file.text());
      const id = await importAsNewTeam(backend, backup);
      toast(t('backup.imported', { name: backup.team.name }));
      done(id);
    } catch (err) {
      toast(t(errorKey(err)), 'error');
    } finally {
      setBusy(false);
    }
  };

  const upload = async (team: Team) => {
    if (!backend) return;
    setBusy(true);
    try {
      const id = await copyLocalTeam(team.id, backend);
      toast(t('team.uploaded', { name: team.name }));
      done(id);
    } catch (err) {
      toast(t(errorKey(err)), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="setup">
      <div className="setup-inner">
        <div className="setup-head">
          <LogoFull width={88} />
          <div>
            <h1>{canCancel ? t('team.addOrJoin') : t('team.welcome')}</h1>
            <p className="muted">{account?.email ? t('team.signedAs', { email: account.email }) : t('team.setupText')}</p>
          </div>
          {canCancel && <IconButton icon={X} label={t('common.close')} onClick={() => navigate('', { replace: true })} />}
        </div>

        <div className="setup-grid">
          <form className="card stack" onSubmit={create}>
            <h2 className="card-title">
              <Plus size={20} aria-hidden /> {t('team.create')}
            </h2>
            <TextField label={t('team.name')} value={name} onChange={setName} placeholder={t('team.namePh')} required autoFocus maxLength={60} />
            <TextField label={t('team.season')} value={season} onChange={setSeason} maxLength={20} />
            <p className="hint">Se crea con las categorías del club: Minivoley, U12, U14, U16, U18 y TC (damas y varones). Puedes cambiarlas en Ajustes.</p>
            <Button type="submit" variant="accent" disabled={busy || !name.trim()} block>
              {t('team.createBtn')}
            </Button>
          </form>

          {isCloud ? (
            <form className="card stack" onSubmit={join}>
              <h2 className="card-title">
                <KeyRound size={20} aria-hidden /> {t('team.join')}
              </h2>
              <p className="muted small">{t('team.joinText')}</p>
              <TextField label={t('team.code')} value={code} onChange={(v) => setCode(v.toUpperCase())} placeholder="ABCD-2345" maxLength={12} autoComplete="off" />
              <Button type="submit" disabled={busy || code.replace(/[^A-Z0-9]/gi, '').length < 8} block icon={LogIn}>
                {t('team.joinBtn')}
              </Button>
            </form>
          ) : (
            cloudAvailable && (
              <div className="card stack">
                <h2 className="card-title">
                  <KeyRound size={20} aria-hidden /> {t('team.shareTitle')}
                </h2>
                <p className="muted small">{t('team.shareLocalText')}</p>
                <Button onClick={switchToCloud} icon={LogIn} block>
                  {t('settings.connectCloud')}
                </Button>
              </div>
            )
          )}
        </div>

        {isCloud && locals.length > 0 && (
          <div className="card stack">
            <h2 className="card-title">
              <CloudUpload size={20} aria-hidden /> {t('team.uploadTitle')}
            </h2>
            <p className="muted small">{t('team.uploadText')}</p>
            {locals.map((tm) => (
              <Button key={tm.id} onClick={() => upload(tm)} disabled={busy} icon={CloudUpload}>
                {tm.name}
              </Button>
            ))}
          </div>
        )}

        <div className="setup-foot">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void importFile(f);
            }}
          />
          <Button variant="ghost" icon={FileUp} onClick={() => fileRef.current?.click()} disabled={busy}>
            {t('backup.importBtn')}
          </Button>
        </div>
      </div>
    </div>
  );
}
