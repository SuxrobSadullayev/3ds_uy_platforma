'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/form'
import { ProviderSelect, type PaymentProviderId } from '@/components/payments/provider-select'
import { useI18n } from '@/lib/i18n/client'
import { payDealEscrow } from '@/server/deals/actions'

export function PayEscrowForm({ dealId, providers, amountLabel }: { dealId: string; providers: PaymentProviderId[]; amountLabel: string }) {
  const { t } = useI18n()
  const [provider, setProvider] = useState<PaymentProviderId | undefined>(providers[0])
  const [error, setError] = useState<string | null>(null)
  const [redirecting, setRedirecting] = useState(false)
  const [pending, start] = useTransition()
  const busy = pending || redirecting
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t.deals.actions.payEscrowHint.replace('{amount}', amountLabel)}</p>
      <ProviderSelect providers={providers} value={provider} onChange={setProvider} />
      {providers.length > 0 ? (
        <Button
          variant="accent"
          disabled={busy || !provider}
          aria-busy={busy}
          onClick={() =>
            provider &&
            start(async () => {
              setError(null)
              const res = await payDealEscrow({ dealId, provider })
              if (!res.ok) return setError(res.error)
              setRedirecting(true)
              window.location.assign(res.data.checkoutUrl)
            })
          }
        >
          {t.deals.actions.payEscrow}
        </Button>
      ) : null}
      <div aria-live="polite">
        {redirecting ? <p className="text-sm text-muted">{t.deals.actions.redirecting}</p> : null}
        <FormError message={error} />
      </div>
    </div>
  )
}
