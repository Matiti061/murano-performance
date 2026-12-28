import { useEffect, useMemo, useRef, useState } from 'react';
import { CloudUpload, Copy, DatabaseBackup, Download, FileUp, LogIn, LogOut, RefreshCw, Share2, ShieldCheck, Smartphone, Trash2, UserCheck, UserMinus, UserRound } from 'lucide-react';
import { Button, Field, PageHeader, Section, Segmented } from '../components/ui';
import { useFeedback } from '../components/feedback';
import { useApp, useTeam } from '../data/store';
import { addToTeam, buildBackup, importAsNewTeam, parseBackup } from '../data/backup';
import { copyLocalTeam, localTeams } from '../data/migrate';
import type { Member, Role, Team } from '../data/types';
import { readAll } from '../data/readAll';
import { DEFAULT_CATEGORIES } from '../data/club';
import { plain } from '../data/surveyNames';
import { MyDataDialog } from './MyData';
import { ScheduleSection } from './Schedule';
import { EditorsDialog } from './plan/Permissions';
import { OldAppDialog } from './OldAppDialog';
import { useI18n } from '../lib/i18n';
import { useEditableDoc, useTheme } from '../lib/hooks';
import { errorKey } from '../lib/errors';
import { navigate } from '../lib/router';
import { downloadText, slug, todayISO } from '../lib/util';

export function SettingsScreen() {
  const { t } = useI18n();
  const app = useApp();
  const team = useTeam();
  const { toast, confirm } = useFeedback();
  const [theme, setTheme] = useTheme();
  const [busy, setBusy] = useState(false);
  const [meOpen, setMeOpen] = useState(false);
  const [editorsOpen, setEditorsOpen] = useState(false);
  const [oldOpen, setOldOpen] = useState(false);
  const [newCat, setNewCat] = useState('');
  const canAdmin = team.role === 'owner' || team.role === 'admin';
  const fileRef = useRef<HTMLInputElement>(null);
  const backend = app.backend!;
  const isCloud = backend.kind === 'cloud';
  // Con cuenta el club es uno solo: no se borra, y los administradores no salen de él desde aquí
  const canLeave = isCloud && !canAdmin;
  const [locals, setLocals] = useState<Team[]>([]);
  useEffect(() => {
    if (isCloud && !app.demo) localTeams().then(setLocals).catch(() => setLocals([]));
  }, [isCloud, app.demo]);

  const { draft, update } = useEditableDoc<Team>(team.team, (d) =>
    backend.updateTeam(d.id, { name: d.name.trim() || team.team.name, season: d.season }).catch((e) => toast(t(errorKey(e)), 'error')),
  );

  /** Cambia las categorías del club. Afecta a todos los entrenadores, así que siempre se puede deshacer. */
  const setCategories = async (next: string[], done: string) => {
    const before = team.team.categories;
    const put = (categories: string[]) => backend.updateTeam(team.team.id, { categories }).catch((e) => toast(t(errorKey(e)), 'error'));
    void put(next);
    toast(done, 'info', { label: 'Deshacer', run: () => void put(before) });
  };
  const hidden = 'Sus planificaciones, su plantel y su asistencia no se borran, pero nadie los verá hasta que la agregues de nuevo con el mismo nombre.';
  const dropCategory = async (c: string) => {
    if (await confirm({ title: `¿Quitar «${c}» del club?`, text: `Deja de aparecer para todos los entrenadores. ${hidden}`, confirmLabel: 'Quitar categoría', danger: true }))
      void setCategories(team.team.categories.filter((x) => x !== c), `Se quitó «${c}»`);
  };
  const addCategory = () => {
    const c = newCat.replace(/\s+/g, ' ').trim();
    if (!c) return;
    const same = team.team.categories.find((x) => plain(x) === plain(c));
    if (same) return toast(`Esa categoría ya está: «${same}»`, 'info');
    void setCategories([...team.team.categories, c], `Se agregó «${c}»`);
    setNewCat('');
  };
  const resetCategories = async () => {
    const lost = team.team.categories.filter((c) => !DEFAULT_CATEGORIES.includes(c));
    if (!lost.length || (await confirm({ title: '¿Usar las categorías del club?', text: `Se quitan: ${lost.join(', ')}. ${hidden}`, confirmLabel: 'Usar las del club', danger: true })))
      void setCategories(DEFAULT_CATEGORIES, 'Se cargaron las categorías del club');
  };

  const members = useMemo(() => [...team.members].sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.name.localeCompare(b.name))), [team.members]);

  const exportTeam = async () => {
    let data;
    try {
      data = await readAll(backend, team.team.id);
    } catch (e) {
      toast(t(errorKey(e)), 'error');
      return;
    }
    const backup = buildBackup(team.team, data);
    downloadText(`murano-${slug(team.team.name)}-${todayISO()}.json`, JSON.stringify(backup, null, 1));
    toast(t('backup.exported'));
  };

  const importFile = async (file: File) => {
    setBusy(true);
    try {
      const backup = parseBackup(await file.text());
      if (isCloud) {
        const n = await addToTeam(backend, team.team.id, backup, { uid: app.account!.uid, admin: canAdmin, members: team.members.map((m) => m.uid) });
        toast(t('backup.restored', { n }));
        return;
      }
      const id = await importAsNewTeam(backend, backup);
      app.selectTeam(id);
      toast(t('backup.imported', { name: backup.team.name }));
      navigate('', { replace: true });
    } catch (e) {
      toast(t(errorKey(e)), 'error');
    } finally {
      setBusy(false);
    }
  };

  const copyLocal = async (local: Team) => {
    setBusy(true);
    try {
      const n = await copyLocalTeam(local.id, backend, team.team.id, app.account!.uid);
      toast(t('team.uploaded', { n }));
    } catch (e) {
      toast(t(errorKey(e)), 'error');
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    if (!team.team.inviteCode) return;
    try {
      await navigator.clipboard.writeText(team.team.inviteCode);
      toast(t('share.copied'));
    } catch {
      toast(team.team.inviteCode, 'info');
    }
  };

  const shareCode = async () => {
    const code = team.team.inviteCode;
    if (!code) return;
    const text = t('share.message', { team: team.team.name, code, url: window.location.origin + window.location.pathname });
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Murano Performance', text });
      } catch {
        /* cancelado */
      }
    } else {
      await navigator.clipboard?.writeText(text);
      toast(t('share.copied'));
    }
  };

  const regenerate = async () => {
    if (!backend.regenerateInvite) return;
    if (!(await confirm({ title: t('share.regenTitle'), text: t('share.regenText'), confirmLabel: t('share.regen') }))) return;
    try {
      await backend.regenerateInvite(team.team.id);
      toast(t('share.regenDone'));
    } catch (e) {
      toast(t(errorKey(e)), 'error');
    }
  };

  const deleteTeam = async () => {
    const ok = await confirm({
      title: t('team.deleteTitle', { name: team.team.name }),
      text: t('team.deleteText'),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await backend.deleteTeam(team.team.id);
      app.selectTeam(null);
      toast(t('team.deleted'));
      navigate('', { replace: true });
    } catch (e) {
      toast(t(errorKey(e)), 'error');
    } finally {
      setBusy(false);
    }
  };

  const leaveTeam = async () => {
    if (!backend.leaveTeam) return;
    if (!(await confirm({ title: t('team.leaveTitle', { name: team.team.name }), text: t('team.leaveText'), confirmLabel: t('team.leave'), danger: true }))) return;
    try {
      await backend.leaveTeam(team.team.id);
      app.selectTeam(null);
      navigate('', { replace: true });
    } catch (e) {
      toast(t(errorKey(e)), 'error');
    }
  };

  return (
    <div className="page settings">
      <PageHeader title={t('settings.title')} />

      <div className="settings-grid">
        <Section title={t('settings.team')}>
          {draft && (
            <div className="stack">
              <Field label={t('team.name')} htmlFor="tm-name">
                <input id="tm-name" className="input" value={draft.name} maxLength={60} disabled={!canAdmin} onChange={(e) => update((d) => ({ ...d, name: e.target.value }))} />
              </Field>
              <div className="row-2">
                <Field label={t('team.season')} htmlFor="tm-season">
                  <input id="tm-season" className="input" value={draft.season ?? ''} maxLength={20} disabled={!canAdmin} onChange={(e) => update((d) => ({ ...d, season: e.target.value }))} />
                </Field>
              </div>
              <div>
                <p className="field-label">Categorías del club ({team.team.categories.length})</p>
                <div className="chips" style={{ margin: '6px 0' }}>
                  {team.team.categories.map((c) => (
                    <span key={c} className="chip">
                      {c}
                      {canAdmin && (
                        <button type="button" className="chipx" aria-label={`Quitar ${c}`} onClick={() => void dropCategory(c)}>
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                {canAdmin && (
                  <div className="row-actions">
                    <input className="input" style={{ flex: '1 1 180px', width: 'auto' }} value={newCat} maxLength={40} placeholder="Nueva categoría, ej. U13 Mixto" onChange={(e) => setNewCat(e.target.value)} />
                    <Button onClick={addCategory} disabled={!newCat.trim()}>
                      Agregar
                    </Button>
                    {team.team.categories.join() !== DEFAULT_CATEGORIES.join() && (
                      <Button variant="ghost" onClick={() => void resetCategories()}>
                        Usar las del club
                      </Button>
                    )}
                  </div>
                )}
              </div>
              <Button icon={UserRound} onClick={() => setMeOpen(true)}>
                Mis datos
              </Button>
            </div>
          )}
          <MyDataDialog open={meOpen} onClose={() => setMeOpen(false)} />
        </Section>

        <Section title={t('settings.share')}>
          {isCloud ? (
            <div className="stack">
              {app.demo ? (
                <p className="notice">En el club real, aquí está el código para invitar a los demás entrenadores. Esta lista es de ejemplo: puedes cambiar roles y categorías.</p>
              ) : (
                <>
                  <p className="muted small">{t('share.text')}</p>
                  <div className="invite-code" aria-label={t('team.code')}>
                    {team.team.inviteCode ?? '—'}
                  </div>
                  <div className="row-actions">
                    <Button icon={Copy} onClick={copyCode}>
                      {t('share.copy')}
                    </Button>
                    <Button icon={Share2} variant="primary" onClick={shareCode}>
                      {t('share.share')}
                    </Button>
                    {canAdmin && (
                      <Button icon={RefreshCw} variant="ghost" onClick={regenerate}>
                        {t('share.regen')}
                      </Button>
                    )}
                  </div>
                </>
              )}
              <Button icon={UserCheck} onClick={() => setEditorsOpen(true)}>
                Quién puede editar mis planificaciones
              </Button>
              <EditorsDialog open={editorsOpen} onClose={() => setEditorsOpen(false)} />
              <h3 className="subhead">{t('share.members', { n: members.length })}</h3>
              <ul className="member-list">
                {members.map((m) => (
                  <MemberRow key={m.uid} m={m} me={m.uid === app.account?.uid} canAdmin={canAdmin} categories={team.team.categories} />
                ))}
              </ul>
            </div>
          ) : (
            <div className="stack">
              <p className="muted small">{t('share.localText')}</p>
              {app.cloudAvailable ? (
                <Button icon={LogIn} variant="primary" onClick={app.switchToCloud}>
                  {t('settings.connectCloud')}
                </Button>
              ) : (
                <p className="notice">{t('share.notConfigured')}</p>
              )}
            </div>
          )}
        </Section>

        <ScheduleSection />

        <Section title={t('settings.preferences')}>
          <div className="stack">
            <Field label={t('settings.theme')}>
              <Segmented
                label={t('settings.theme')}
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'auto', label: t('settings.themeAuto') },
                  { value: 'light', label: t('settings.themeLight') },
                  { value: 'dark', label: t('settings.themeDark') },
                ]}
              />
            </Field>
          </div>
        </Section>

        {!app.demo && (
          <Section title={t('settings.data')}>
            <div className="stack">
              <p className="muted small">{t(isCloud ? 'backup.textCloud' : 'backup.text')}</p>
              <div className="row-actions">
                <Button icon={Download} onClick={exportTeam}>
                  {t('backup.exportBtn')}
                </Button>
                {canAdmin && (
                  <Button icon={FileUp} variant="ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
                    {t('backup.importBtn')}
                  </Button>
                )}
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
              </div>
              {locals.length > 0 && (
                <>
                  <p className="muted small">{t('team.uploadText')}</p>
                  <div className="row-actions">
                    {locals.map((x) => (
                      <Button key={x.id} icon={CloudUpload} onClick={() => copyLocal(x)} disabled={busy}>
                        Copiar «{x.name}» al club
                      </Button>
                    ))}
                  </div>
                </>
              )}
              {canAdmin && (
                <>
                  <p className="muted small">¿Tienes planificaciones en la app anterior de Murano? Tráelas con los archivos exportados desde Supabase.</p>
                  <div className="row-actions">
                    <Button icon={DatabaseBackup} onClick={() => setOldOpen(true)}>
                      Cargar datos de la app anterior
                    </Button>
                  </div>
                  <OldAppDialog open={oldOpen} onClose={() => setOldOpen(false)} />
                </>
              )}
              {!isCloud && (
                <p className={`storage-status ${app.persisted ? 'ok' : ''}`}>
                  <ShieldCheck size={16} aria-hidden /> {app.persisted ? t('settings.persisted') : t('settings.notPersisted')}
                </p>
              )}
            </div>
          </Section>
        )}

        <Section title={t('settings.account')}>
          {isCloud ? (
            <div className="stack">
              <p>
                {app.demo ? 'Estás mirando un club de prueba. Al salir se borra todo lo que hiciste en él.' : <>{t('settings.signedAs')} <strong>{app.account?.email}</strong></>}
              </p>
              <div className="row-actions">
                <Button icon={LogOut} onClick={app.signOut}>
                  {app.demo ? 'Salir de la prueba' : t('settings.signOut')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="stack">
              <p className="muted small">
                <Smartphone size={16} aria-hidden /> {t('settings.localMode')}
              </p>
            </div>
          )}
        </Section>

        {(!isCloud || canLeave) && (
          <Section title={t('settings.danger')}>
            <div className="row-actions">
              {canLeave ? (
                <Button variant="danger" icon={UserMinus} onClick={leaveTeam}>
                  {t('team.leave')}
                </Button>
              ) : (
                <Button variant="danger" icon={Trash2} onClick={deleteTeam} disabled={busy}>
                  {t('team.delete')}
                </Button>
              )}
            </div>
          </Section>
        )}

        <Section title={t('settings.about')} className="span-2">
          <p className="muted small">{t('settings.aboutText', { v: __APP_VERSION__ })}</p>
          <p className="muted small">{app.demo ? 'Lo que haces en la prueba queda solo en esta pestaña.' : isCloud ? t('settings.privacyCloud') : t('settings.privacyLocal')}</p>
        </Section>
      </div>
    </div>
  );
}

const ROLES: [Role, string][] = [
  ['coach', 'Entrenador'],
  ['admin', 'Administrador y supervisor'],
  ['kine', 'Kinesiólogo'],
];

/** Un entrenador del club: rol y categorías asignadas (los edita el supervisor). */
function MemberRow({ m, me, canAdmin, categories }: { m: Member; me: boolean; canAdmin: boolean; categories: string[] }) {
  const app = useApp();
  const { team } = useTeam();
  const { toast, confirm } = useFeedback();
  const [open, setOpen] = useState(false);
  const editable = canAdmin && m.role !== 'owner';
  const cats = m.categories ?? [];
  const upd = (patch: Partial<Pick<Member, 'role' | 'categories'>>) =>
    app.backend?.updateMember?.(team.id, m.uid, patch).catch(() => toast('No se pudo guardar. Revisa tu conexión.', 'error'));
  const roleLabel = m.role === 'owner' ? 'Administrador y supervisor' : (ROLES.find((r) => r[0] === m.role)?.[1] ?? 'Entrenador');
  const seesAll = m.role !== 'coach';
  return (
    <li style={{ flexWrap: 'wrap' }}>
      <span className="team-avatar" aria-hidden>
        {(m.name || '?').slice(0, 2).toUpperCase()}
      </span>
      <span className="menu-item-text" style={{ flex: 1 }}>
        <strong>
          {m.name}
          {me ? ' (tú)' : ''}
        </strong>
        <small>
          {roleLabel} · {seesAll ? 'todas las categorías' : cats.length ? cats.join(', ') : 'sin categorías asignadas'}
        </small>
      </span>
      {editable && (
        <Button size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Listo' : 'Editar'}
        </Button>
      )}
      {open && editable && (
        <div style={{ flexBasis: '100%', padding: '8px 0 4px' }} className="stack">
          <label className="fld">
            Rol (solo los administradores aprueban planificaciones)
            <select value={m.role} onChange={(e) => upd({ role: e.target.value as Role })}>
              {ROLES.map(([r, l]) => (
                <option key={r} value={r}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          {m.role === 'coach' && (
            <div>
              <p className="field-label">Categorías asignadas</p>
              <div className="ckgrid">
                {categories.map((c) => (
                  <label key={c}>
                    <input
                      type="checkbox"
                      checked={cats.includes(c)}
                      onChange={(e) => upd({ categories: e.target.checked ? [...cats, c] : cats.filter((x) => x !== c) })}
                    />
                    {c}
                  </label>
                ))}
              </div>
            </div>
          )}
          <Button
            variant="danger"
            size="sm"
            icon={UserMinus}
            onClick={async () => {
              if (await confirm({ title: `¿Quitar a ${m.name} del club?`, text: 'Deja de ver las planificaciones del club. Puede volver a unirse con el código de invitación.', confirmLabel: 'Quitar', danger: true }))
                app.backend?.removeMember?.(team.id, m.uid).catch(() => toast('No se pudo quitar. Revisa tu conexión.', 'error'));
            }}
          >
            Quitar del club
          </Button>
        </div>
      )}
    </li>
  );
}
