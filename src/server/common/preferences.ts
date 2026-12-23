'use server'

import { eq } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { getCurrentUser } from '@/lib/auth/session'
import { getDb, schema } from '@/lib/db'
import { LOCALE_COOKIE, isLocale } from '@/lib/i18n/config'

export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return
  ;(await cookies()).set(LOCALE_COOKIE, locale, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  const user = await getCurrentUser()
  if (user) await getDb().update(schema.users).set({ locale }).where(eq(schema.users.id, user.id))
}
