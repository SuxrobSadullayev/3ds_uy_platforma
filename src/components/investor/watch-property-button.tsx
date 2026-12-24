'use client'

import { Eye } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n/client'
import { watchProperty } from '@/server/investor/actions'

/** "Watch this price" button for property pages (investors only — render it only for investor users). */
export function WatchPropertyButton({ propertyId, initiallyWatching = false }: { propertyId: string; initiallyWatching?: boolean }) {
  const { t } = useI18n()
  const [watching, setWatching] = useState(initiallyWatching)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        variant="outline"
        disabled={pending || watching}
        aria-busy={pending}
        onClick={() =>
          start(async () => {
            const r = await watchProperty({ propertyId })
            if (r.ok) setWatching(true)
            setError(r.ok ? null : r.error)
          })
        }
      >
        <Eye aria-hidden />
        {watching ? t.investor.watchlist.watching : t.investor.watchlist.watchButton}
      </Button>
      {error ? (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      ) : null}
    </span>
  )
}
