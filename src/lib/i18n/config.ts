import type { Locale } from '@/lib/format'

export const LOCALES = ['uz', 'ru', 'en'] as const satisfies readonly Locale[]
export const DEFAULT_LOCALE: Locale = 'uz'
export const LOCALE_COOKIE = 'mulk_locale'
export const LOCALE_LABELS: Record<Locale, string> = { uz: "O'zbekcha", ru: 'Русский', en: 'English' }

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v)
}
