'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, FormError, FormSuccess, Textarea } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import type { ActionResult, ActionState } from '@/lib/action'
import { useI18n } from '@/lib/i18n/client'
import { cancelAuction, finalizeAuction, scheduleAuction } from '@/server/auctions/operator-actions'

type IdAction<T> = (prev: ActionState<T>, fd: FormData) => Promise<ActionResult<T>>

/** One-click state change (schedule / finalize) with an explanation and result message. */
function StateChangeForm<T>({ id, action, label, hint, success, variant }: { id: string; action: IdAction<T>; label: string; hint: string; success: string; variant: 'primary' | 'accent' }) {
  const [state, formAction] = useActionState(action, null)
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-muted">{hint}</p>
      <FormError message={state && !state.ok ? state.error : null} />
      <FormSuccess message={state?.ok ? success : null} />
      <SubmitButton variant={variant} className="w-full">
        {label}
      </SubmitButton>
    </form>
  )
}

export function ScheduleForm({ id }: { id: string }) {
  const { t } = useI18n()
  const d = t.operator.detail
  return <StateChangeForm id={id} action={scheduleAuction} label={d.schedule} hint={d.scheduleHint} success={d.scheduled} variant="primary" />
}

export function FinalizeForm({ id, hasWinner }: { id: string; hasWinner: boolean }) {
  const { t } = useI18n()
  const d = t.operator.detail
  return (
    <StateChangeForm
      id={id}
      action={finalizeAuction}
      label={d.finalize}
      hint={hasWinner ? d.finalizeHint : d.finalizeNoWinner}
      success={hasWinner ? d.protocolCreated : d.finalized}
      variant="accent"
    />
  )
}

export function CancelAuctionDialog({ id }: { id: string }) {
  const { t } = useI18n()
  const d = t.operator.detail
  const [open, setOpen] = useState(false)
  const [state, formAction] = useActionState(async (prev: ActionState<void>, fd: FormData): Promise<ActionResult<void>> => {
    const r = await cancelAuction(prev, fd)
    if (r.ok) setOpen(false)
    return r
  }, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <>
      <FormSuccess message={state?.ok ? d.cancelled : null} />
      <Button variant="danger" className="w-full" onClick={() => setOpen(true)}>
        {d.cancel}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={d.cancelTitle}>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <p className="text-sm text-muted">{d.cancelHint}</p>
          <FormError message={state && !state.ok && !fe ? state.error : null} />
          <Field id="cancel-reason" label={d.reason} error={fe?.reason}>
            <Textarea id="cancel-reason" name="reason" required minLength={5} maxLength={500} aria-invalid={!!fe?.reason} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t.common.actions.close}
            </Button>
            <SubmitButton variant="danger">{d.cancelSubmit}</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  )
}
