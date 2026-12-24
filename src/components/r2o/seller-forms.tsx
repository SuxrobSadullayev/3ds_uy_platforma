'use client'

import { useActionState } from 'react'
import { Field, FormError, FormSuccess, Input, Textarea } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { R2O_DEFAULT_EQUITY_PERCENT } from '@/lib/r2o/schedule'
import { approveAgreement, cancelAgreement, extendAgreement } from '@/server/r2o/actions'

export function R2oApproveForm({ id, disabled }: { id: string; disabled?: boolean }) {
  const { t } = useI18n()
  const d = t.r2o.detail
  const [state, formAction] = useActionState(approveAgreement, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <div aria-live="polite">
        <FormError message={state && !state.ok ? state.error : null} />
        <FormSuccess message={state?.ok ? d.approved : null} />
      </div>
      <input type="hidden" name="id" value={id} />
      <Field id={`ap-eq-${id.slice(0, 8)}`} label={d.approveEquity} error={fe?.equityPercent}>
        <Input id={`ap-eq-${id.slice(0, 8)}`} name="equityPercent" type="number" min={0} max={100} defaultValue={R2O_DEFAULT_EQUITY_PERCENT} required className="sm:w-40" />
      </Field>
      <div>
        <SubmitButton variant="accent" disabled={disabled}>
          {d.approve}
        </SubmitButton>
      </div>
    </form>
  )
}

export function R2oExtendForm({ id }: { id: string }) {
  const { t } = useI18n()
  const d = t.r2o.detail
  const [state, formAction] = useActionState(extendAgreement, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <div aria-live="polite">
        <FormError message={state && !state.ok ? state.error : null} />
        <FormSuccess message={state?.ok ? d.extended : null} />
      </div>
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-end gap-3">
        <Field id={`ex-m-${id.slice(0, 8)}`} label={d.extendMonths} error={fe?.months}>
          <Input id={`ex-m-${id.slice(0, 8)}`} name="months" type="number" min={1} max={60} defaultValue={6} required className="w-32" />
        </Field>
        <SubmitButton variant="outline">{d.extend}</SubmitButton>
      </div>
    </form>
  )
}

/** Reject / cancel with an optional reason (seller), or withdraw (tenant). */
export function R2oCancelForm({ id, label, confirmText }: { id: string; label: string; confirmText: string }) {
  const { t } = useI18n()
  const d = t.r2o.detail
  const [state, formAction] = useActionState(async (_prev: Awaited<ReturnType<typeof cancelAgreement>> | null, fd: FormData) => cancelAgreement(fd), null)
  return (
    <form
      action={formAction}
      className="flex flex-col gap-3"
      noValidate
      onSubmit={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault()
      }}
    >
      <FormError message={state && !state.ok ? state.error : null} />
      <input type="hidden" name="id" value={id} />
      <Field id={`cn-r-${id.slice(0, 8)}`} label={d.reason}>
        <Textarea id={`cn-r-${id.slice(0, 8)}`} name="reason" maxLength={1000} className="min-h-16" />
      </Field>
      <div>
        <SubmitButton variant="danger">{label}</SubmitButton>
      </div>
    </form>
  )
}
