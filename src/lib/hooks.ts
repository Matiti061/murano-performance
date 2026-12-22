import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BaseDoc } from '../data/types';
import { debounce } from './util';

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export type ThemePref = 'auto' | 'light' | 'dark';

export function applyTheme(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#071426' : '#0b1f3a');
}

export function useTheme(): [ThemePref, (p: ThemePref) => void] {
  const [pref, setPref] = useState<ThemePref>(() => (localStorage.getItem('mv.theme') as ThemePref) || 'auto');
  useEffect(() => {
    applyTheme(pref);
    if (pref !== 'auto') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('auto');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [pref]);
  const set = useCallback((p: ThemePref) => {
    localStorage.setItem('mv.theme', p);
    setPref(p);
  }, []);
  return [pref, set];
}

const stripMeta = (d: BaseDoc) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { updatedAt, ...rest } = d;
  return JSON.stringify(rest);
};

/**
 * Edición de un documento con guardado automático (debounce).
 * - Los cambios propios se ven al instante (borrador local).
 * - Los cambios remotos (otro entrenador) reemplazan el borrador si no hay edición pendiente.
 */
export function useEditableDoc<T extends BaseDoc>(doc: T | undefined, save: (d: T) => void, delay = 600) {
  const [draft, setDraft] = useState<T | undefined>(doc);
  const lastKnown = useRef<string | undefined>(doc ? stripMeta(doc) : undefined);
  const pending = useRef(false);
  const saveRef = useRef(save);
  saveRef.current = save;

  const debounced = useMemo(
    () =>
      debounce((d: T) => {
        pending.current = false;
        lastKnown.current = stripMeta(d);
        saveRef.current(d);
      }, delay),
    [delay],
  );

  // Guardar lo pendiente al salir de la pantalla o al ocultar la app
  useEffect(() => {
    const flush = () => debounced.flush();
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
      debounced.flush();
    };
  }, [debounced]);

  useEffect(() => {
    if (!doc) return;
    const json = stripMeta(doc);
    if (json !== lastKnown.current && !pending.current) {
      lastKnown.current = json;
      setDraft(doc);
    }
  }, [doc]);

  const update = useCallback(
    (fn: (d: T) => T) => {
      setDraft((cur) => {
        if (!cur) return cur;
        const next = fn(cur);
        pending.current = true;
        debounced(next);
        return next;
      });
    },
    [debounced],
  );

  return { draft, update, flush: () => debounced.flush() };
}

/** Media query reactiva. */
export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}
