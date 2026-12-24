'use client'

import { useActionState } from 'react'
import { Field, FormError, FormSuccess, Input, Textarea } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { bankNextStatuses, type MortgageStatus } from '@/lib/mortgage/rules'
import { decideApplication } from '@/server/bank/actions'

type Target = 'reviewing' | 'pre_approved' | 'approved' | 'rejected'


export function DecisionForm({ id, status, defaultRate }: { id: string; status: MortgageStatus; defaultRate: number }) {
  const { t } = useI18n()
  const a = t.bank.apps
  const [state, formAction] = useActionState(decideApplication, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  const options = bankNextStatuses(status).filter((s): s is Target => s !== 'submitted' && s !== 'withdrawn')
  if (options.length === 0) return <p className="text-sm text-muted">{a.final}</p>
  const label: Record<Target, string> = { reviewing: a.startReview, pre_approved: a.preApprove, approved: a.approve, rejected: a.reject }
  const needsRate = options.some((o) => o === 'pre_approved' || o === 'approved')
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <div aria-live="polite">
        <FormError message={state && !state.ok ? state.error : null} />
        <FormSuccess message={state?.ok ? a.saved : null} />
      </div>
      <input type="hidden" name="id" value={id} />
      {needsRate ? (
        <Field id="d-rate" label={a.rateLabel} error={fe?.rate}>
          <Input id="d-rate" name="rate" inputMode="decimal" defaultValue={defaultRate} aria-invalid={!!fe?.rate} />
        </Field>
      ) : null}
      <Field id="d-note" label={a.noteLabel} error={fe?.note}>
        <Textarea id="d-note" name="note" maxLength={2000} aria-invalid={!!fe?.note} />
      </Field>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <SubmitButton key={o} name="to" value={o} variant={o === 'rejected' ? 'danger' : o === 'approved' ? 'accent' : 'primary'}>
            {label[o]}
          </SubmitButton>
        ))}
      </div>
    </form>
  )
}
