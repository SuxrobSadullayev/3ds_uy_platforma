'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { LOCALES, LOCALE_LABELS } from '@/lib/i18n/config'
import { useI18n } from '@/lib/i18n/client'
import { setLocale } from '@/server/common/preferences'

export function LocaleSwitch() {
  const { locale, t } = useI18n()
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <select
      aria-label={t.common.language}
      value={locale}
      disabled={pending}
      onChange={(e) => start(async () => {
        await setLocale(e.target.value)
        router.refresh()
      })}
      className="h-9 rounded-lg border border-border bg-surface px-2 text-sm"
    >
      {LOCALES.map((l) => (
        <option key={l} value={l}>
          {LOCALE_LABELS[l]}
        </option>
      ))}
    </select>
  )
}
