'use client'

import { ShoppingCart } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/form'
import { useI18n } from '@/lib/i18n/client'
import { startDeal } from '@/server/deals/actions'

/** "Sotib olish" — starts (or reopens) the buyer's deal for a sale listing and opens it. */
export function StartDealButton({ propertyId }: { propertyId: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col gap-2">
      <Button
        size="lg"
        variant="accent"
        disabled={pending}
        aria-busy={pending}
        aria-describedby={`start-deal-hint-${propertyId}`}
        onClick={() =>
          start(async () => {
            setError(null)
            const res = await startDeal({ propertyId })
            if (res.ok) router.push(`/bitimlar/${res.data.id}`)
            else setError(res.error)
          })
        }
      >
        <ShoppingCart aria-hidden />
        {t.deals.actions.start}
      </Button>
      <p id={`start-deal-hint-${propertyId}`} className="text-xs text-muted">
        {t.deals.actions.startHint}
      </p>
      <div aria-live="polite">
        <FormError message={error} />
      </div>
    </div>
  )
}
