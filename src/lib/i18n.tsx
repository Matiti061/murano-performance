import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { es, type Dict } from '../i18n/es';
import { en } from '../i18n/en';
import { fromISO } from './util';

export type Lang = 'es' | 'en';
export type TKey = keyof Dict;
export type TFn = (key: TKey, vars?: Record<string, string | number>) => string;

const DICTS: Record<Lang, Dict> = { es, en };
const KEY = 'mv.lang';

function initialLang(): Lang {
  // Por ahora la app está solo en español (club de Puerto Montt).
  return localStorage.getItem(KEY) === 'en' ? 'en' : 'es';
}

interface I18nCtx {
  lang: Lang;
  setLang(l: Lang): void;
  t: TFn;
  /** Formatea una fecha ISO con Intl en el idioma actual. */
  fmtDate(iso: string, opts?: Intl.DateTimeFormatOptions): string;
  locale: string;
}

const Ctx = createContext<I18nCtx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    localStorage.setItem(KEY, l);
    setLangState(l);
  }, []);

  const value = useMemo<I18nCtx>(() => {
    const dict = DICTS[lang];
    const locale = lang === 'es' ? 'es-CL' : 'en-GB';
    const t: TFn = (key, vars) => {
      let s: string = dict[key] ?? es[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    };
    const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
      new Intl.DateTimeFormat(locale, opts).format(fromISO(iso));
    return { lang, setLang, t, fmtDate, locale };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n fuera de I18nProvider');
  return ctx;
}
