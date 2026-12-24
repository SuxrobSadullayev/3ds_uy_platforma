'use client'

import { useActionState } from 'react'
import { Field, FormError, Select } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { payInstallment } from '@/server/r2o/actions'

const PROVIDER_LABEL: Record<string, string> = { payme: 'Payme', click: 'Click', uzum: 'Uzum', manual: 'Test' }

export function R2oPayForm({ agreementId, providers, amountLabel }: { agreementId: string; providers: string[]; amountLabel: string }) {
  const { t } = useI18n()
  const d = t.r2o.detail
  const [state, formAction] = useActionState(payInstallment, null)
  if (providers.length === 0) return <p className="text-sm text-muted">{d.noProviders}</p>
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3" noValidate>
      <div className="w-full" aria-live="polite">
        <FormError message={state && !state.ok ? state.error : null} />
      </div>
      <input type="hidden" name="agreementId" value={agreementId} />
      <Field id={`pay-${agreementId.slice(0, 8)}`} label={d.provider_}>
        <Select id={`pay-${agreementId.slice(0, 8)}`} name="provider" defaultValue={providers[0]} className="w-40">
          {providers.map((p) => (
            <option key={p} value={p}>
              {PROVIDER_LABEL[p] ?? p}
            </option>
          ))}
        </Select>
      </Field>
      <SubmitButton variant="accent">
        {d.pay} · {amountLabel}
      </SubmitButton>
    </form>
  )
}
