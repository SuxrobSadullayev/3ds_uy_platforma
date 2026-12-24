'use client'

import { useActionState, useId } from 'react'
import { Field, FormError, Select } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { formatMoney } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { registerForAuction } from '@/server/auctions/actions'

type Provider = 'payme' | 'click' | 'uzum' | 'manual'

/** Registration + deposit checkout (deposit and non-refundable participation fee in one payment). */
export function RegisterForm({
  auctionId,
  deposit,
  fee,
  providers,
  retry,
}: {
  auctionId: string
  deposit: number
  fee: number
  providers: Provider[]
  retry: boolean
}) {
  const { t, locale } = useI18n()
  const [state, action] = useActionState(registerForAuction, null)
  const selectId = useId()
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="auctionId" value={auctionId} />
      <FormError message={state && !state.ok ? state.error : null} />
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{t.auction.register.deposit}</dt>
          <dd className="tabular-nums">{formatMoney(deposit, locale)}</dd>
        </div>
        {fee > 0 ? (
          <div className="flex justify-between gap-3">
            <dt className="text-muted">{t.auction.register.fee}</dt>
            <dd className="tabular-nums">{formatMoney(fee, locale)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-3 border-t border-border pt-1 font-semibold">
          <dt>{t.auction.register.total}</dt>
          <dd className="tabular-nums">{formatMoney(deposit + fee, locale)}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted">{t.auction.register.note}</p>
      <Field id={selectId} label={t.auction.register.provider}>
        <Select id={selectId} name="provider" defaultValue={providers[0]} required>
          {providers.map((p) => (
            <option key={p} value={p}>
              {t.auction.register.providers[p]}
            </option>
          ))}
        </Select>
      </Field>
      <SubmitButton variant="accent" className="w-full">
        {retry ? t.auction.register.retry : t.auction.register.submit}
      </SubmitButton>
    </form>
  )
}
