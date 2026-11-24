import { useState, useEffect, useMemo, useCallback, type FC, type ReactNode } from 'react';
import type { LocaleCode, Translations } from './types.ts';
import { SUPPORTED_LOCALES } from './constants.ts';
import { I18nContext } from './context.ts';
import { en } from './locales/en.ts';

// Dynamic locale loaders so non-English languages are only fetched when requested
const LOCALE_LOADERS: Record<LocaleCode, () => Promise<{ [key: string]: Translations }>> = {
  en: () => Promise.resolve({ en }),
  es: () => import('./locales/es.ts'),
  'zh-Hans': () => import('./locales/zh-Hans.ts'),
  ar: () => import('./locales/ar.ts'),
  fr: () => import('./locales/fr.ts'),
  hi: () => import('./locales/hi.ts'),
  bn: () => import('./locales/bn.ts'),
  'pt-BR': () => import('./locales/pt-BR.ts'),
  id: () => import('./locales/id.ts'),
  ur: () => import('./locales/ur.ts'),
};

const DICTIONARY_CACHE: Partial<Record<LocaleCode, Translations>> = {
  en,
};

/**
 * Detect locale authoritatively from the URL path (/es/, /ar/) or query (?lang=es),
 * falling back to localStorage or default English.
 */
function resolveInitialLocale(): LocaleCode {
  if (typeof window === 'undefined') return 'en';

  try {
    // 1. Authoritative URL path check: e.g. /es/ or /es
    const pathname = window.location.pathname.toLowerCase();
    const pathMatch = pathname.match(/^\/([a-z]{2}(?:-[a-z0-9]+)?)(?:\/|$)/i);
    if (pathMatch) {
      const pathCandidate = pathMatch[1];
      const matched = SUPPORTED_LOCALES.find(
        (l) => l.code.toLowerCase() === pathCandidate.toLowerCase(),
      );
      if (matched) return matched.code;
    }

    // 2. Authoritative URL search parameter check: e.g. ?lang=es
    const params = new URLSearchParams(window.location.search);
    const langParam = params.get('lang');
    if (langParam) {
      const matched = SUPPORTED_LOCALES.find(
        (l) => l.code.toLowerCase() === langParam.toLowerCase(),
      );
      if (matched) return matched.code;
    }

    // 3. Persistent user preference in localStorage
    const saved = localStorage.getItem('netdetect_locale') as LocaleCode | null;
    if (saved && SUPPORTED_LOCALES.some((l) => l.code === saved)) {
      return saved;
    }
  } catch {
    // Storage/URL restriction fallback
  }

  return 'en';
}

export const I18nProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<LocaleCode>(resolveInitialLocale);
  const [activeDictionary, setActiveDictionary] = useState<Translations>(
    () => DICTIONARY_CACHE[locale] || en,
  );

  const localeMeta = useMemo(() => {
    return SUPPORTED_LOCALES.find((l) => l.code === locale) || SUPPORTED_LOCALES[0];
  }, [locale]);

  // Load locale dictionary asynchronously if not already cached
  useEffect(() => {
    let isCancelled = false;

    if (!DICTIONARY_CACHE[locale]) {
      const loader = LOCALE_LOADERS[locale];
      if (loader) {
        loader()
          .then((module) => {
            if (isCancelled) return;
            // The exported object key matches the file convention (e.g. es, zhHans, ptBR, ur)
            const dict = Object.values(module)[0] as Translations;
            if (dict) {
              DICTIONARY_CACHE[locale] = dict;
              setActiveDictionary(dict);
            }
          })
          .catch((err) => {
            console.error(`[I18nProvider] Failed to load locale "${locale}":`, err);
            setActiveDictionary(en);
          });
      }
    }

    return () => {
      isCancelled = true;
    };
  }, [locale]);

  // Synchronize document attributes and update URL cleanly
  const setLocale = useCallback(
    (newLocale: LocaleCode) => {
      setLocaleState(newLocale);
      if (DICTIONARY_CACHE[newLocale]) {
        setActiveDictionary(DICTIONARY_CACHE[newLocale]!);
      }
      try {
        localStorage.setItem('netdetect_locale', newLocale);

        if (typeof window !== 'undefined') {
          const currentPath = window.location.pathname;
          const searchParams = new URLSearchParams(window.location.search);
          
          // If already on a path like /es/ or /es, update the path prefix
          const pathMatch = currentPath.match(/^\/([a-z]{2}(?:-[a-z0-9]+)?)(?:\/|$)(.*)/i);
          if (pathMatch) {
            const remainder = pathMatch[2] ? `/${pathMatch[2]}` : '';
            const newPath = newLocale === 'en' ? `/${remainder}`.replace(/\/+/g, '/') : `/${newLocale}${remainder}`;
            searchParams.delete('lang');
            const searchStr = searchParams.toString() ? `?${searchParams.toString()}` : '';
            window.history.replaceState({}, '', `${newPath}${searchStr}${window.location.hash}`);
          } else {
            // Reflect in URL query parameter without reload
            if (newLocale === 'en') {
              searchParams.delete('lang');
            } else {
              searchParams.set('lang', newLocale);
            }
            const searchStr = searchParams.toString() ? `?${searchParams.toString()}` : '';
            window.history.replaceState({}, '', `${currentPath}${searchStr}${window.location.hash}`);
          }
        }
      } catch {
        // Ignore storage or history restriction errors
      }
    },
    [],
  );

  useEffect(() => {
    // Synchronize document attributes for accessibility and search engines
    document.documentElement.lang = locale;
    document.documentElement.dir = localeMeta.dir;
    document.title = activeDictionary?.meta?.title || en.meta.title;
  }, [locale, localeMeta, activeDictionary]);

  // Listen for browser popstate (e.g. back/forward navigation across locale URLs)
  useEffect(() => {
    const handlePopState = () => {
      const detected = resolveInitialLocale();
      setLocaleState(detected);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const value = useMemo(
    () => ({
      locale,
      localeMeta,
      setLocale,
      t: activeDictionary || en,
      availableLocales: SUPPORTED_LOCALES,
      dir: localeMeta.dir,
    }),
    [locale, localeMeta, setLocale, activeDictionary],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};
