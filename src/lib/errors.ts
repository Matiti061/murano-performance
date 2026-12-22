import { AppError } from '../data/backend';
import type { TKey } from './i18n';

const KNOWN: Record<string, TKey> = {
  'auth.invalid-credential': 'auth.err.credentials',
  'auth.wrong-password': 'auth.err.credentials',
  'auth.user-not-found': 'auth.err.credentials',
  'auth.invalid-email': 'auth.err.email',
  'auth.email-already-in-use': 'auth.err.inUse',
  'auth.weak-password': 'auth.err.weak',
  'auth.too-many-requests': 'auth.err.tooMany',
  'auth.network-request-failed': 'error.offline',
  'invite.invalid': 'team.err.invite',
  offline: 'error.offline',
  unavailable: 'error.offline',
  'permission-denied': 'error.permission',
  'team.notOwner': 'team.err.notOwner',
  'backup.invalidJson': 'backup.err.json',
  'backup.notOurs': 'backup.err.format',
};

/** Clave de traducción para un error cualquiera. */
export function errorKey(e: unknown): TKey {
  const code = e instanceof AppError ? e.code : e instanceof Error && KNOWN[e.message] ? e.message : (e as { code?: string })?.code;
  return (code && KNOWN[code]) || 'error.generic';
}
