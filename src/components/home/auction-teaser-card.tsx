import { Gavel, Timer } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { fmt, formatDateTime, formatMoney, formatMoneyShort, type Locale } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { HomeAuction } from '@/server/home/queries'

export function AuctionTeaserCard({ auction, t, locale }: { auction: HomeAuction; t: Dictionary; locale: Locale }) {
  const s = t.home.auctions
  const live = auction.status === 'live'
  const price = live ? auction.currentPrice : auction.startingPrice
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[16/9] bg-surface-2">
        {auction.coverUrl ? (
          <Image src={auction.coverUrl} alt="" fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">
            <Gavel className="size-10" aria-hidden />
          </div>
        )}
        <div className="absolute left-2 top-2">
          {live ? (
            <Badge tone="danger">
              <span className="size-2 animate-pulse rounded-full bg-current" aria-hidden />
              {s.live}
            </Badge>
          ) : (
            <Badge tone="brand">{s.scheduled}</Badge>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-medium text-muted">{fmt(s.lot, { n: auction.lotNumber })}</p>
        <h3 className="line-clamp-2 font-medium leading-snug">
          <Link href={`/auktsion/${auction.id}`} className="after:absolute after:inset-0 after:content-['']">
            {auction.title}
          </Link>
        </h3>
        <div className="mt-auto">
          <p className="text-xs text-muted">{live ? s.currentPrice : s.startingPrice}</p>
          <p className="text-lg font-bold tabular-nums" title={formatMoney(price, locale)}>
            {formatMoneyShort(price, locale)}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span className="inline-flex items-center gap-1">
            <Timer className="size-4" aria-hidden />
            <time dateTime={live ? auction.endsAt : auction.startsAt}>
              {fmt(live ? s.endsAt : s.startsAt, { date: formatDateTime(live ? auction.endsAt : auction.startsAt, locale) })}
            </time>
          </span>
          {live ? <span>{fmt(s.bids, { n: auction.bidCount })}</span> : null}
        </div>
      </div>
    </article>
  )
}
