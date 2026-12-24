'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/form'
import { useI18n } from '@/lib/i18n/client'
import { decideTestPayment } from '@/server/payments/actions'

export function TestPaymentActions({ paymentId, returnPath }: { paymentId: string; returnPath?: string }) {
  const { t } = useI18n()
  const p = t.deals.payments
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const decide = (decision: 'pay' | 'cancel') =>
    start(async () => {
      setError(null)
      // On success the action redirects; only errors come back.
      const res = await decideTestPayment({ paymentId, decision, returnPath })
      if (res && !res.ok) setError(res.error)
    })
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="accent" size="lg" disabled={pending} aria-busy={pending} onClick={() => decide('pay')}>
          {p.testPay}
        </Button>
        <Button variant="outline" size="lg" disabled={pending} onClick={() => decide('cancel')}>
          {p.testCancel}
        </Button>
      </div>
      <div aria-live="polite">
        <FormError message={error} />
      </div>
    </div>
  )
}
