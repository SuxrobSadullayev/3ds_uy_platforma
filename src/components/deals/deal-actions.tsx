'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, FormError, Textarea } from '@/components/ui/form'
import { useI18n } from '@/lib/i18n/client'
import { cancelDeal, confirmHandover } from '@/server/deals/actions'

/** Cancel (buyer/seller, before signing) with an optional reason. */
export function CancelDealButton({ dealId, escrowPaid }: { dealId: string; escrowPaid: boolean }) {
  const { t } = useI18n()
  const a = t.deals.actions
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {a.cancel}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={a.cancelTitle}>
        <div className="flex flex-col gap-4">
          <p className="text-sm">{a.cancelText}</p>
          {escrowPaid ? <p className="text-sm font-medium text-warning">{a.cancelRefundText}</p> : null}
          <Field id={`cancel-reason-${dealId}`} label={a.cancelReason}>
            <Textarea id={`cancel-reason-${dealId}`} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div aria-live="polite">
            <FormError message={error} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t.common.actions.close}
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              aria-busy={pending}
              onClick={() =>
                start(async () => {
                  setError(null)
                  const res = await cancelDeal({ dealId, reason: reason.trim() || undefined })
                  if (!res.ok) return setError(res.error)
                  setOpen(false)
                  router.refresh()
                })
              }
            >
              {a.cancelSubmit}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  )
}

/** Seller confirms the handover — irreversible, so it asks first. */
export function ConfirmHandoverButton({ dealId }: { dealId: string }) {
  const { t } = useI18n()
  const a = t.deals.actions
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <>
      <Button variant="accent" onClick={() => setOpen(true)}>
        {a.confirmHandover}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={a.confirmHandoverTitle}>
        <div className="flex flex-col gap-4">
          <p className="text-sm">{a.confirmHandoverText}</p>
          <div aria-live="polite">
            <FormError message={error} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t.common.actions.close}
            </Button>
            <Button
              variant="accent"
              disabled={pending}
              aria-busy={pending}
              onClick={() =>
                start(async () => {
                  setError(null)
                  const res = await confirmHandover({ dealId })
                  if (!res.ok) return setError(res.error)
                  setOpen(false)
                  router.refresh()
                })
              }
            >
              {t.common.actions.confirm}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  )
}
