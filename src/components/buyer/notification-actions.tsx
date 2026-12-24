'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n/client'
import { markAllNotificationsRead, markNotificationRead } from '@/server/notifications/actions'

export function MarkReadButton({ id }: { id: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await markNotificationRead({ id })
          if (res.ok) router.refresh()
        })
      }
    >
      {t.buyer.notifications.markRead}
    </Button>
  )
}

export function MarkAllReadButton() {
  const { t } = useI18n()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        aria-busy={pending}
        onClick={() =>
          start(async () => {
            const res = await markAllNotificationsRead({})
            if (res.ok) {
              setError(null)
              router.refresh()
            } else setError(res.error)
          })
        }
      >
        {t.buyer.notifications.markAll}
      </Button>
      <p aria-live="polite" className="text-xs text-danger">
        {error}
      </p>
    </div>
  )
}
