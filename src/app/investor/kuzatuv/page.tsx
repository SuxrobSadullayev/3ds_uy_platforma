import type { Metadata } from 'next'
import Link from 'next/link'
import { RemoveWatchButton } from '@/components/investor/action-buttons'
import { GrowthText } from '@/components/investor/growth-text'
import { WatchForm } from '@/components/investor/watch-form'
import { Card, CardBody, CardHeader, EmptyState, PageHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDateTime, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { knownDistricts } from '@/server/avm/service'
import { favoriteProperties, getWatchlist } from '@/server/investor/queries'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).investor.watchlist.title }
}

export default async function WatchlistPage() {
  const user = await requirePageUser('investor')
  const [t, locale, items, favorites, districts] = await Promise.all([getT(), getLocale(), getWatchlist(user.id), favoriteProperties(user.id), knownDistricts()])
  const w = t.investor.watchlist
  const money = (v: number, perM2: boolean) => `${formatMoney(v, locale)}${perM2 ? w.perM2 : ''}`
  return (
    <>
      <PageHeader title={w.title} description={w.subtitle} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          {items.length === 0 ? (
            <EmptyState title={w.emptyTitle} text={w.emptyText} />
          ) : (
            <Card>
              <Table>
                <thead>
                  <tr>
                    <Th>{w.table.target}</Th>
                    <Th className="text-right">{w.table.baseline}</Th>
                    <Th className="text-right">{w.table.current}</Th>
                    <Th className="text-right">{w.table.change}</Th>
                    <Th className="text-right">{w.table.threshold}</Th>
                    <Th>{w.table.checked}</Th>
                    <Th>
                      <span className="sr-only">{w.remove}</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => {
                    const perM2 = !i.propertyId
                    return (
                      <tr key={i.id}>
                        <Td className="font-medium">
                          {i.propertyId ? (
                            <Link href={`/mulklar/${i.propertyId}`} className="hover:underline">
                              {i.propertyTitle}
                            </Link>
                          ) : (
                            <>
                              {i.district}
                              <span className="block text-xs font-normal text-muted">{i.region}</span>
                            </>
                          )}
                        </Td>
                        <Td className="text-right tabular-nums">{money(i.baselineValue, perM2)}</Td>
                        <Td className="text-right tabular-nums">{i.currentValue === null ? <span className="text-muted">{w.unavailable}</span> : money(i.currentValue, perM2)}</Td>
                        <Td className="text-right">
                          <GrowthText value={i.changePercent} />
                        </Td>
                        <Td className="text-right tabular-nums">±{i.thresholdPercent}%</Td>
                        <Td className="text-muted tabular-nums">{i.lastCheckedAt ? formatDateTime(i.lastCheckedAt, locale) : w.never}</Td>
                        <Td>
                          <RemoveWatchButton id={i.id} label={w.remove} />
                        </Td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            </Card>
          )}
        </div>
        <Card>
          <CardHeader title={w.addTitle} />
          <CardBody>
            <WatchForm favorites={favorites} districts={districts} />
          </CardBody>
        </Card>
      </div>
    </>
  )
}
