'use client'

import { Badge } from '@/components/ui/badge'
import type { AuctionStatus } from '@/lib/auction/rules'
import { useI18n } from '@/lib/i18n/client'

const TONE = {
  draft: 'neutral',
  scheduled: 'brand',
  live: 'danger',
  ended: 'warning',
  finalized: 'success',
  cancelled: 'neutral',
} as const satisfies Record<AuctionStatus, 'neutral' | 'brand' | 'danger' | 'warning' | 'success'>

export function AuctionStatusBadge({ status }: { status: AuctionStatus }) {
  const { t } = useI18n()
  return (
    <Badge tone={TONE[status]}>
      {status === 'live' ? <span className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" aria-hidden /> : null}
      {t.auction.status[status]}
    </Badge>
  )
}
