'use client'

import { useId } from 'react'
import { useI18n } from '@/lib/i18n/client'

export type PaymentProviderId = 'payme' | 'click' | 'uzum' | 'manual'

/** Radio group of the payment providers the server reported as available (`availableProviders()`). */
export function ProviderSelect({
  providers,
  name = 'provider',
  value,
  onChange,
}: {
  providers: PaymentProviderId[]
  name?: string
  value?: PaymentProviderId
  onChange?: (p: PaymentProviderId) => void
}) {
  const { t } = useI18n()
  const labelId = useId()
  if (providers.length === 0) {
    return (
      <p role="status" className="text-sm text-muted">
        {t.deals.actions.noProviders}
      </p>
    )
  }
  return (
    <fieldset aria-labelledby={labelId} className="flex flex-col gap-2">
      <legend id={labelId} className="mb-1 text-sm font-medium">
        {t.deals.payments.providerLabel}
      </legend>
      <div className="flex flex-wrap gap-2">
        {providers.map((p, i) => (
          <label
            key={p}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 dark:has-[:checked]:bg-brand-900"
          >
            <input
              type="radio"
              name={name}
              value={p}
              className="accent-brand-600"
              {...(onChange ? { checked: value === p, onChange: () => onChange(p) } : { defaultChecked: i === 0 })}
            />
            {t.deals.payments.providers[p]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
