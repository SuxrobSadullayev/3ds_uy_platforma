'use client'

import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useI18n } from '@/lib/i18n/client'

type Status = 'pending' | 'paid' | 'failed' | 'refunded'

/** Shows a payment's status and polls it every 3 s while it is pending (gateway callbacks may lag the redirect). */
export function PaymentStatus({ paymentId, initial }: { paymentId: string; initial: Status }) {
  const { t } = useI18n()
  const p = t.deals.payments
  const [status, setStatus] = useState<Status>(initial)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (status !== 'pending') return
    let attempts = 0
    const timer = setInterval(async () => {
      attempts += 1
      // Stop after ~10 minutes; the user can reload.
      if (attempts > 200) return clearInterval(timer)
      try {
        const res = await fetch(`/api/payments/${paymentId}/status`, { cache: 'no-store' })
        if (!res.ok) throw new Error(String(res.status))
        const json = (await res.json()) as { status: Status }
        setFailed(false)
        setStatus(json.status)
      } catch {
        setFailed(true)
      }
    }, 3000)
    return () => clearInterval(timer)
  }, [paymentId, status])

  const Icon = status === 'paid' ? CheckCircle2 : status === 'pending' ? Clock : XCircle
  const tone = status === 'paid' ? 'text-success' : status === 'pending' ? 'text-warning' : 'text-danger'
  return (
    <div className="flex flex-col items-center gap-3 text-center" aria-live="polite" aria-atomic="true">
      <Icon className={`size-14 ${tone} ${status === 'pending' ? 'motion-safe:animate-pulse' : ''}`} aria-hidden />
      <p className="text-lg font-semibold">{p.status[status]}</p>
      <p className="text-muted">{p.result[status]}</p>
      {failed ? <p className="text-sm text-danger">{p.pollError}</p> : null}
    </div>
  )
}
