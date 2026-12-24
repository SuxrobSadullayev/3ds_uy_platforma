'use client'

import { useActionState, useState } from 'react'
import { Field, FormError, Input, Select } from '@/components/ui/form'
import { fmt, formatMoney } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { buyShares } from '@/server/investor/actions'
import { PendingButton, submitKeepingValues } from './form-utils'

type Provider = 'payme' | 'click' | 'uzum' | 'manual'

export function BuySharesForm({ offeringId, pricePerShare, remaining, providers }: { offeringId: string; pricePerShare: number; remaining: number; providers: Provider[] }) {
  const { t, locale } = useI18n()
  const f = t.investor.fractional
  const [state, formAction, pending] = useActionState(buyShares, null)
  const [shares, setShares] = useState('1')
  const fe = state && !state.ok ? state.fieldErrors : undefined
  const n = Number(shares)
  if (providers.length === 0) return <p className="text-sm text-muted">{f.noProviders}</p>
  return (
    <form onSubmit={submitKeepingValues(formAction)} className="flex flex-col gap-3" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      <input type="hidden" name="offeringId" value={offeringId} />
      <div className="grid grid-cols-2 gap-3">
        <Field id={`s-${offeringId}`} label={f.shares} error={fe?.shares}>
          <Input id={`s-${offeringId}`} name="shares" type="number" min={1} max={remaining} value={shares} onChange={(e) => setShares(e.target.value)} aria-invalid={!!fe?.shares} />
        </Field>
        <Field id={`p-${offeringId}`} label={f.provider} error={fe?.provider}>
          <Select id={`p-${offeringId}`} name="provider" defaultValue={providers[0]}>
            {providers.map((p) => (
              <option key={p} value={p}>
                {f.providers[p]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <p className="text-sm tabular-nums text-muted" aria-live="polite">
        {Number.isInteger(n) && n > 0 ? fmt(f.total, { value: formatMoney(n * pricePerShare, locale) }) : null}
      </p>
      <PendingButton pending={pending} variant="accent">
        {f.buy}
      </PendingButton>
    </form>
  )
}
