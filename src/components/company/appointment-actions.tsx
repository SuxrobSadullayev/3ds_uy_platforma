'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { canHostTransition } from '@/lib/catalog/appointments'
import { useI18n } from '@/lib/i18n/client'
import { respondAppointment } from '@/server/appointments/actions'

type Status = 'requested' | 'confirmed' | 'cancelled' | 'completed'

/** Confirm / cancel / complete buttons for an incoming viewing request (only valid transitions are shown). */
export function AppointmentActions({ id, status, scheduledAt }: { id: string; status: Status; scheduledAt: string }) {
  const { t } = useI18n()
  const a = t.company.appointments
  const [pending, start] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const router = useRouter()
  const at = new Date(scheduledAt)

  const respond = (to: 'confirmed' | 'cancelled' | 'completed') => {
    if (to === 'cancelled' && !window.confirm(a.confirmCancel)) return
    setMessage(null)
    start(async () => {
      const res = await respondAppointment(id, to)
      setMessage(res.ok ? { ok: true, text: a.done } : { ok: false, text: res.error })
      if (res.ok) router.refresh()
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-1">
        {canHostTransition(status, 'confirmed', at) ? (
          <Button size="sm" disabled={pending} onClick={() => respond('confirmed')}>
            {a.confirm}
          </Button>
        ) : null}
        {canHostTransition(status, 'completed', at) ? (
          <Button size="sm" variant="accent" disabled={pending} onClick={() => respond('completed')}>
            {a.complete}
          </Button>
        ) : null}
        {canHostTransition(status, 'cancelled', at) ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => respond('cancelled')}>
            {a.cancel}
          </Button>
        ) : null}
      </div>
      <p aria-live="polite" className={message?.ok ? 'text-xs text-muted' : 'text-xs text-danger'}>
        {message?.text}
      </p>
    </div>
  )
}
