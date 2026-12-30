'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { getDictionary, DEFAULT_LOCALE, type Dictionary, type Locale } from './index.ts';

interface LocaleContextValue {
  readonly locale: Locale;
  readonly dict: Dictionary;
}

const DEFAULT_CONTEXT: LocaleContextValue = Object.freeze({
  locale: DEFAULT_LOCALE,
  dict: getDictionary(DEFAULT_LOCALE),
});

const LocaleContext = createContext<LocaleContextValue>(DEFAULT_CONTEXT);

export function LocaleProvider({
  locale,
  children,
}: {
  readonly locale: Locale;
  readonly children: ReactNode;
}) {
  const value: LocaleContextValue = {
    locale,
    dict: getDictionary(locale),
  };
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext).locale;
}

export function useDictionary(): Dictionary {
  return useContext(LocaleContext).dict;
}
