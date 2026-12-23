import 'server-only'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import type { Locale } from '@/lib/format'
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from './config'
import { dictionaries, type Dictionary } from './dictionaries'

/** Locale from cookie, then Accept-Language, then default (uz). */
export const getLocale = cache(async (): Promise<Locale> => {
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value
  if (isLocale(fromCookie)) return fromCookie
  const accept = (await headers()).get('accept-language') ?? ''
  const preferred = accept.split(',')[0]?.slice(0, 2).toLowerCase()
  return isLocale(preferred) ? preferred : DEFAULT_LOCALE
})

/** Server-side dictionary: `const t = await getT(); t.common.nav.catalog` */
export async function getT(): Promise<Dictionary> {
  return dictionaries[await getLocale()]
}
