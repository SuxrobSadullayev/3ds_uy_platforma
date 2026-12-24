'use client'

import { useActionState, useState } from 'react'
import { Field, FormError, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { fmt, formatMoney } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { buildR2oSchedule, R2O_DEFAULT_EQUITY_PERCENT, R2O_MAX_TERM_MONTHS } from '@/lib/r2o/schedule'
import { applyR2o } from '@/server/r2o/actions'

export function R2oApplyForm({ propertyId, price, monthly, minMonths, today }: { propertyId: string; price: number; monthly: number; minMonths: number; today: string }) {
  const { t, locale } = useI18n()
  const a = t.r2o.apply
  const [state, formAction] = useActionState(applyR2o, null)
  const [term, setTerm] = useState(String(minMonths))
  const fe = state && !state.ok ? state.fieldErrors : undefined
  const n = Number(term)
  const valid = Number.isInteger(n) && n >= minMonths && n <= R2O_MAX_TERM_MONTHS
  const preview = valid ? buildR2oSchedule({ lockedPrice: price, monthlyPayment: monthly, equityPercent: R2O_DEFAULT_EQUITY_PERCENT, termMonths: n, startDate: today }) : null
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      <input type="hidden" name="propertyId" value={propertyId} />
      <Field id="r2o-term" label={a.term} error={fe?.termMonths} hint={fmt(a.termHint, { min: minMonths, max: R2O_MAX_TERM_MONTHS })}>
        <Input
          id="r2o-term"
          name="termMonths"
          type="number"
          min={minMonths}
          max={R2O_MAX_TERM_MONTHS}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          required
          aria-invalid={!!fe?.termMonths || !valid}
        />
      </Field>
      <p className="text-sm text-muted">{fmt(a.equityNote, { p: R2O_DEFAULT_EQUITY_PERCENT })}</p>
      <div className="rounded-lg bg-surface-2 p-4" aria-live="polite">
        <p className="text-sm text-muted">{a.finalBuyout}</p>
        <p className="text-2xl font-bold tabular-nums">{preview ? formatMoney(preview.finalBuyoutPrice, locale) : '—'}</p>
      </div>
      <div>
        <SubmitButton disabled={!valid}>{a.submit}</SubmitButton>
      </div>
    </form>
  )
}
