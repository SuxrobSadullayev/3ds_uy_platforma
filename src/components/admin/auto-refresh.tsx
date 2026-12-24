'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

/** Re-renders the server page every `seconds` while the tab is visible. */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter()
  const { t } = useI18n()
  const [updated, setUpdated] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      router.refresh()
      setUpdated(new Date())
    }, seconds * 1000)
    return () => clearInterval(id)
  }, [router, seconds])
  return (
    <p className="text-xs text-muted">
      {t.admin.dashboard.autoRefresh} ·{' '}
      <span suppressHydrationWarning>
        {fmt(t.admin.dashboard.updatedAt, { time: updated.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) })}
      </span>
    </p>
  )
}
