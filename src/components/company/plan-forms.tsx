'use client'

import { useActionState, useId } from 'react'
import { Field, FormError, Select } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { PLAN_IDS, type PlanId } from '@/lib/company/plans'
import { useI18n } from '@/lib/i18n/client'
import { buyPremium, buySubscription } from '@/server/company/actions'

type Provider = 'payme' | 'click' | 'uzum' | 'manual'

function ProviderSelect({ id, providers }: { id: string; providers: Provider[] }) {
  const { t } = useI18n()
  return (
    <Field id={id} label={t.company.plan.provider}>
      <Select id={id} name="provider" defaultValue={providers[0]}>
        {providers.map((p) => (
          <option key={p} value={p}>
            {t.company.plan.providers[p]}
          </option>
        ))}
      </Select>
    </Field>
  )
}

/** Buy / extend the subscription; the server decides the amount and redirects to the payment page. */
export function SubscriptionForm({ providers, defaultPlan, lockedPlan }: { providers: Provider[]; defaultPlan: PlanId; lockedPlan: PlanId | null }) {
  const { t } = useI18n()
  const p = t.company.plan
  const uid = useId()
  const [state, action] = useActionState(buySubscription, null)
  return (
    <form action={action} className="flex flex-col gap-4">
      <FormError message={state && !state.ok ? state.error : null} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${uid}-plan`} label={p.choosePlan}>
          <Select id={`${uid}-plan`} name="plan" defaultValue={lockedPlan ?? defaultPlan}>
            {PLAN_IDS.map((id) => (
              <option key={id} value={id} disabled={lockedPlan !== null && id !== lockedPlan}>
                {p.names[id]}
              </option>
            ))}
          </Select>
        </Field>
        <ProviderSelect id={`${uid}-provider`} providers={providers} />
      </div>
      <SubmitButton className="self-start">{lockedPlan ? p.extend : p.buy}</SubmitButton>
    </form>
  )
}

/** Buy 30 days of premium placement for one active listing. */
export function PremiumForm({ providers, listings }: { providers: Provider[]; listings: { id: string; title: string }[] }) {
  const { t } = useI18n()
  const p = t.company.plan
  const uid = useId()
  const [state, action] = useActionState(buyPremium, null)
  return (
    <form action={action} className="flex flex-col gap-4">
      <FormError message={state && !state.ok ? state.error : null} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${uid}-property`} label={p.premium.listing}>
          <Select id={`${uid}-property`} name="propertyId" required>
            {listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </Select>
        </Field>
        <ProviderSelect id={`${uid}-provider`} providers={providers} />
      </div>
      <SubmitButton variant="accent" className="self-start">
        {p.premium.buy}
      </SubmitButton>
    </form>
  )
}
