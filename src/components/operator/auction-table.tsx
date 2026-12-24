import Link from 'next/link'
import { AuctionStatusBadge } from '@/components/auction/status-badge'
import { Table, Td, Th } from '@/components/ui/table'
import { formatDateTime, formatMoney, type Locale } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { ManagedAuctionRow } from '@/server/auctions/queries'

/** Operator's auction table (server-rendered). */
export function OperatorAuctionTable({ rows, t, locale }: { rows: ManagedAuctionRow[]; t: Dictionary; locale: Locale }) {
  const c = t.operator.list.columns
  return (
    <Table>
      <thead>
        <tr>
          <Th>{c.lot}</Th>
          <Th>{c.title}</Th>
          <Th>{c.status}</Th>
          <Th className="text-right">{c.price}</Th>
          <Th className="text-right">{c.bids}</Th>
          <Th className="text-right">{c.participants}</Th>
          <Th>{c.period}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((a) => (
          <tr key={a.id} className="hover:bg-surface-2">
            <Td className="font-mono text-xs">{a.lotNumber}</Td>
            <Td>
              <Link href={`/davlat-operator/auktsionlar/${a.id}`} className="font-medium text-brand-600 hover:underline dark:text-brand-200">
                {a.title}
              </Link>
              <span className="block text-xs text-muted">{t.auction.types[a.type]}</span>
            </Td>
            <Td>
              <AuctionStatusBadge status={a.status} />
            </Td>
            <Td className="text-right tabular-nums whitespace-nowrap">{formatMoney(a.status === 'scheduled' || a.status === 'draft' ? a.startingPrice : a.currentPrice, locale)}</Td>
            <Td className="text-right tabular-nums">{a.bidCount}</Td>
            <Td className="text-right tabular-nums">{a.participants}</Td>
            <Td className="text-xs whitespace-nowrap text-muted">
              {formatDateTime(a.startsAt, locale)}
              <br />
              {formatDateTime(a.endsAt, locale)}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}
