import { createContext } from 'react';
import type { LocaleCode, LocaleMeta, Translations } from './types.ts';

export interface I18nContextValue {
  locale: LocaleCode;
  localeMeta: LocaleMeta;
  setLocale: (locale: LocaleCode) => void;
  t: Translations;
  availableLocales: LocaleMeta[];
  dir: 'ltr' | 'rtl';
}

export const I18nContext = createContext<I18nContextValue | null>(null);

