'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { Locale } from '@/lib/format'
import { dictionaries, type Dictionary } from './dictionaries'

const I18nContext = createContext<{ locale: Locale; t: Dictionary }>({ locale: 'uz', t: dictionaries.uz })

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <I18nContext.Provider value={{ locale, t: dictionaries[locale] }}>{children}</I18nContext.Provider>
}

/** Client-side dictionary: `const { t, locale } = useI18n()` */
export function useI18n(): { locale: Locale; t: Dictionary } {
  return useContext(I18nContext)
}
