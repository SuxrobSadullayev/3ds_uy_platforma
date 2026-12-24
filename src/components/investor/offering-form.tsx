'use client'

import { useActionState } from 'react'
import { Field, FormError, Input, Select } from '@/components/ui/form'
import { formatMoney } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { createOffering } from '@/server/investor/actions'
import { PendingButton, submitKeepingValues } from './form-utils'

export function OfferingForm({ properties }: { properties: { id: string; title: string; price: number }[] }) {
  const { t, locale } = useI18n()
  const f = t.investor.fractional.form
  const [state, formAction, pending] = useActionState(createOffering, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  if (properties.length === 0) return <p className="text-sm text-muted">{f.noProperties}</p>
  return (
    <form onSubmit={submitKeepingValues(formAction)} className="flex flex-col gap-4" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      <Field id="o-propertyId" label={f.property} error={fe?.propertyId}>
        <Select id="o-propertyId" name="propertyId" defaultValue="">
          <option value="">{f.choose}</option>
          {properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} — {formatMoney(p.price, locale)}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="o-totalShares" label={f.totalShares} error={fe?.totalShares}>
          <Input id="o-totalShares" name="totalShares" type="number" min={2} required aria-invalid={!!fe?.totalShares} />
        </Field>
        <Field id="o-pricePerShare" label={f.pricePerShare} error={fe?.pricePerShare}>
          <Input id="o-pricePerShare" name="pricePerShare" inputMode="numeric" required aria-invalid={!!fe?.pricePerShare} />
        </Field>
        <Field id="o-expectedYieldPercent" label={f.expectedYield} error={fe?.expectedYieldPercent}>
          <Input id="o-expectedYieldPercent" name="expectedYieldPercent" type="number" min={0} max={100} step="0.01" required aria-invalid={!!fe?.expectedYieldPercent} />
        </Field>
      </div>
      <PendingButton pending={pending}>{f.submit}</PendingButton>
    </form>
  )
}
