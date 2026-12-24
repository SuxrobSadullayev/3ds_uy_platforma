'use client'

import { useActionState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Checkbox, Field, FormError, FormSuccess, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { updateSettings } from '@/server/admin/actions'

type Provider = 'payme' | 'click' | 'uzum' | 'manual'

export function SettingsForm({
  value,
  configured,
}: {
  value: { commissionPercent: number; realtorCommissionPercent: number; auctionParticipationFee: number; premiumListingMonthly: number; paymentProviders: Provider[] }
  configured: Provider[]
}) {
  const { t } = useI18n()
  const s = t.admin.settings
  const [state, formAction] = useActionState(updateSettings, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  const providers: Provider[] = ['payme', 'click', 'uzum', 'manual']
  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <div aria-live="polite">
        <FormError message={state && !state.ok ? state.error : null} />
        <FormSuccess message={state?.ok ? s.saved : null} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="commissionPercent" label={s.commission} hint={s.commissionHint} error={fe?.commissionPercent}>
          <Input id="commissionPercent" name="commissionPercent" type="number" step="0.1" min={0} max={10} defaultValue={value.commissionPercent} required aria-invalid={!!fe?.commissionPercent} />
        </Field>
        <Field id="realtorCommissionPercent" label={s.realtorCommission} error={fe?.realtorCommissionPercent}>
          <Input id="realtorCommissionPercent" name="realtorCommissionPercent" type="number" step="0.1" min={0} max={10} defaultValue={value.realtorCommissionPercent} required aria-invalid={!!fe?.realtorCommissionPercent} />
        </Field>
        <Field id="auctionParticipationFee" label={s.auctionFee} error={fe?.auctionParticipationFee}>
          <Input id="auctionParticipationFee" name="auctionParticipationFee" type="number" step="1000" min={0} defaultValue={value.auctionParticipationFee} required aria-invalid={!!fe?.auctionParticipationFee} />
        </Field>
        <Field id="premiumListingMonthly" label={s.premiumMonthly} error={fe?.premiumListingMonthly}>
          <Input id="premiumListingMonthly" name="premiumListingMonthly" type="number" step="1000" min={0} defaultValue={value.premiumListingMonthly} required aria-invalid={!!fe?.premiumListingMonthly} />
        </Field>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{s.providers}</legend>
        <p className="text-xs text-muted">{s.providersHint}</p>
        {providers.map((p) => (
          <div key={p} className="flex flex-wrap items-center gap-3">
            <Checkbox name="paymentProviders" value={p} defaultChecked={value.paymentProviders.includes(p)} label={t.admin.providers[p]} />
            <Badge tone={configured.includes(p) ? 'success' : 'warning'}>{configured.includes(p) ? s.configured : s.notConfigured}</Badge>
          </div>
        ))}
        {fe?.paymentProviders ? <p role="alert" className="text-sm text-danger">{fe.paymentProviders}</p> : null}
      </fieldset>
      <SubmitButton className="self-start">{t.common.actions.save}</SubmitButton>
    </form>
  )
}
