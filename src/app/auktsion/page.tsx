import type { Metadata } from 'next'
import Link from 'next/link'
import { AuctionCard } from '@/components/auction/auction-card'
import { EmptyState, PageHeader } from '@/components/ui/card'
import { cn } from '@/lib/cn'
import { getT } from '@/lib/i18n/server'
import { publicMediaUrl } from '@/lib/services/storage'
import { AUCTION_TABS, listPublicAuctions, type AuctionTab } from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.auction.meta.title, description: t.auction.meta.description }
}

export default async function AuctionsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [{ tab: raw }, t] = await Promise.all([searchParams, getT()])
  const tab: AuctionTab = AUCTION_TABS.includes(raw as AuctionTab) ? (raw as AuctionTab) : 'live'
  const rows = await listPublicAuctions(tab)
  const serverNow = new Date().toISOString()
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <PageHeader title={t.auction.title} description={t.auction.subtitle} />
      <nav aria-label={t.auction.tabsLabel} className="mb-6 border-b border-border">
        <ul className="-mb-px flex gap-1 overflow-x-auto">
          {AUCTION_TABS.map((key) => (
            <li key={key}>
              <Link
                href={key === 'live' ? '/auktsion' : `/auktsion?tab=${key}`}
                aria-current={key === tab ? 'page' : undefined}
                className={cn(
                  'block border-b-2 border-transparent px-4 py-2.5 text-sm font-medium whitespace-nowrap text-muted hover:text-fg',
                  key === tab && 'border-brand-600 text-fg',
                )}
              >
                {t.auction.tabs[key]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {rows.length === 0 ? (
        <EmptyState title={t.auction.empty[tab]} text={t.auction.empty.text} />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((a) => (
            <li key={a.id} className="flex">
              <AuctionCard
                serverNow={serverNow}
                item={{
                  id: a.id,
                  title: a.title,
                  lotNumber: a.lotNumber,
                  type: a.type,
                  status: a.status,
                  startingPrice: a.startingPrice,
                  currentPrice: a.currentPrice,
                  bidCount: a.bidCount,
                  startsAt: a.startsAt.toISOString(),
                  endsAt: a.endsAt.toISOString(),
                  region: a.region,
                  coverUrl: a.coverKey ? publicMediaUrl(a.coverKey) : null,
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
