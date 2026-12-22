import { useState, type FormEvent } from 'react';
import { Smartphone } from 'lucide-react';
import { Button, TextField } from '../components/ui';
import { Brand, LogoFull } from '../components/Logo';
import { useApp } from '../data/store';
import { useFeedback } from '../components/feedback';
import { useI18n } from '../lib/i18n';
import { errorKey } from '../lib/errors';

type Mode = 'signin' | 'signup' | 'reset';

/** Ingreso con la misma presentación de la app del club. */
export function AuthScreen() {
  const { t } = useI18n();
  const { switchToLocal } = useApp();
  const { toast } = useFeedback();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const cloud = await import('../data/cloud');
      if (mode === 'signin') await cloud.signIn(email, password);
      else if (mode === 'signup') await cloud.signUp(name, email, password);
      else {
        await cloud.resetPassword(email);
        toast(t('auth.resetSent'), 'success');
        setMode('signin');
      }
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app">
      <header className="top">
        <Brand />
      </header>
      <main className="login-wrap">
        <div className="login-card">
          <LogoFull width={150} />
          <h2>{mode === 'signin' ? 'Entrar' : mode === 'signup' ? 'Crear cuenta' : 'Recuperar contraseña'}</h2>
          <p className="hint">
            {mode === 'signin'
              ? 'Usa tu correo y contraseña de Murano Performance.'
              : mode === 'signup'
                ? 'Crea tu cuenta. Después te unes al club con el código que te da la dirección técnica.'
                : t('auth.resetText')}
          </p>
          <form className="stack" onSubmit={submit} noValidate style={{ marginTop: 12 }}>
            {mode === 'signup' && <TextField label={t('auth.name')} value={name} onChange={setName} autoComplete="name" maxLength={60} />}
            <TextField label="Correo" type="email" value={email} onChange={setEmail} autoComplete="username" inputMode="email" required />
            {mode !== 'reset' && (
              <TextField
                label={t('auth.password')}
                type="password"
                value={password}
                onChange={setPassword}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                hint={mode === 'signup' ? t('auth.passwordHint') : undefined}
                required
              />
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" variant="accent" size="lg" block disabled={busy || !email || (mode !== 'reset' && !password)}>
              {mode === 'signin' ? 'Entrar' : mode === 'signup' ? t('auth.createAccount') : t('auth.sendReset')}
            </Button>
            <div className="login-links">
              {mode === 'signin' ? (
                <>
                  <button type="button" className="link" onClick={() => setMode('reset')}>
                    {t('auth.forgot')}
                  </button>
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                    }}
                  >
                    Crear cuenta
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                >
                  Ya tengo cuenta: entrar
                </button>
              )}
            </div>
          </form>
          <div className="auth-divider">
            <span>{t('auth.or')}</span>
          </div>
          <Button variant="ghost" block icon={Smartphone} onClick={switchToLocal}>
            {t('auth.useLocal')}
          </Button>
          <p className="hint" style={{ marginTop: 6, textAlign: 'center' }}>
            {t('auth.localHint')}
          </p>
        </div>
      </main>
    </div>
  );
}
