'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n/client'
import { cancelAppointment } from '@/server/appointments/actions'

export function CancelAppointmentButton({ id }: { id: string }) {
  const { t } = useI18n()
  const a = t.buyer.appointments
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        aria-busy={pending}
        onClick={() => {
          if (!window.confirm(a.confirmCancel)) return
          start(async () => {
            const res = await cancelAppointment(id)
            if (res.ok) {
              setError(null)
              router.refresh()
            } else setError(res.error)
          })
        }}
      >
        {a.cancel}
      </Button>
      <p aria-live="polite" className="text-xs text-danger">
        {error}
      </p>
    </div>
  )
}
