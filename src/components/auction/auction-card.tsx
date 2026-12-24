'use client'

import { Gavel, MapPin } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import type { AuctionStatus, AuctionType } from '@/lib/auction/rules'
import { fmt, formatDateTime, formatMoney, formatMoneyShort } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { Countdown, useServerOffset } from './countdown'
import { AuctionStatusBadge } from './status-badge'

export type AuctionCardItem = {
  id: string
  title: string
  lotNumber: string
  type: AuctionType
  status: AuctionStatus
  startingPrice: number
  currentPrice: number
  bidCount: number
  startsAt: string
  endsAt: string
  region: string | null
  coverUrl: string | null
}

export function AuctionCard({ item, serverNow }: { item: AuctionCardItem; serverNow: string }) {
  const { t, locale } = useI18n()
  const offset = useServerOffset(serverNow)
  const hidePrice = item.type === 'sealed' && (item.status === 'live' || item.status === 'scheduled')
  const priceLabel = item.status === 'ended' || item.status === 'finalized' ? t.auction.card.finalPrice : item.bidCount > 0 ? t.auction.card.currentPrice : t.auction.card.startingPrice
  return (
    <article className="group relative flex w-full flex-col overflow-hidden rounded-card border border-border bg-surface shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-ring hover:shadow-md">
      <div className="relative aspect-[16/10] bg-surface-2">
        {item.coverUrl ? (
          <Image src={item.coverUrl} alt={item.title} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">
            <Gavel className="size-12" aria-hidden />
            <span className="sr-only">{t.auction.card.noPhoto}</span>
          </div>
        )}
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          <AuctionStatusBadge status={item.status} />
          <Badge tone="neutral">{t.auction.types[item.type]}</Badge>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-medium text-muted">{fmt(t.auction.card.lot, { n: item.lotNumber })}</p>
        <h2 className="line-clamp-2 font-semibold">
          <Link href={`/auktsion/${item.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {item.title}
          </Link>
        </h2>
        {item.region ? (
          <p className="flex items-center gap-1 text-sm text-muted">
            <MapPin className="size-4" aria-hidden />
            {item.region}
          </p>
        ) : null}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3">
          <div>
            <p className="text-xs text-muted">{priceLabel}</p>
            <p className="text-lg font-bold tabular-nums" title={hidePrice ? undefined : formatMoney(item.currentPrice, locale)}>
              {hidePrice ? t.auction.card.hidden : formatMoneyShort(item.status === 'scheduled' ? item.startingPrice : item.currentPrice, locale)}
            </p>
            <p className="text-xs text-muted">{fmt(t.auction.card.bids, { n: item.bidCount })}</p>
          </div>
          <div className="text-right">
            {item.status === 'live' || item.status === 'scheduled' ? (
              <>
                <p className="text-xs text-muted">{item.status === 'live' ? t.auction.card.endsIn : t.auction.card.startsIn}</p>
                <Countdown target={item.status === 'live' ? item.endsAt : item.startsAt} offsetMs={offset} className="font-semibold" />
              </>
            ) : (
              <p className="text-xs text-muted">{fmt(t.auction.card.endedAt, { date: formatDateTime(item.endsAt, locale) })}</p>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
