import { enabledProviders } from '@/server/payments/providers'
import type { Metadata } from 'next'
import Link from 'next/link'
import { BuySharesForm } from '@/components/investor/buy-shares-form'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatMoney, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { myShares, openOfferings } from '@/server/investor/queries'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).investor.fractional.title }
}

export default async function FractionalPage() {
  const user = await requirePageUser('investor')
  const [t, locale, offerings, mine] = await Promise.all([getT(), getLocale(), openOfferings(), myShares(user.id)])
  const f = t.investor.fractional
  const providers = await enabledProviders()
  return (
    <>
      <PageHeader
        title={f.title}
        description={f.subtitle}
        actions={user.role === 'super_admin' ? <ButtonLink href="/investor/fraksional/yangi">{f.newOffering}</ButtonLink> : undefined}
      />
      <section aria-labelledby="open-offerings" className="mb-8">
        <h2 id="open-offerings" className="mb-3 text-lg font-semibold">
          {f.open}
        </h2>
        {offerings.length === 0 ? (
          <EmptyState title={f.emptyOpen} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {offerings.map(({ offering: o, title, district, region }) => {
              const remaining = o.totalShares - o.sharesSold
              const sold = (o.sharesSold / o.totalShares) * 100
              return (
                <Card key={o.id} className="flex flex-col">
                  <CardHeader
                    title={
                      <Link href={`/mulklar/${o.propertyId}`} className="hover:underline">
                        {title}
                      </Link>
                    }
                    description={`${district}, ${region}`}
                  />
                  <CardBody className="flex flex-1 flex-col gap-3">
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <dt className="text-muted">{f.pricePerShare}</dt>
                      <dd className="text-right font-medium tabular-nums">{formatMoney(o.pricePerShare, locale)}</dd>
                    </dl>
                    <p className="text-sm">{fmt(f.expectedYield, { p: formatNumber(o.expectedYieldPercent, 2) })}</p>
                    <div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(sold)} aria-label={fmt(f.remaining, { n: remaining, total: o.totalShares })}>
                        <div className="h-full rounded-full bg-accent-600" style={{ width: `${sold}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-muted tabular-nums">{fmt(f.remaining, { n: remaining, total: o.totalShares })}</p>
                    </div>
                    <div className="mt-auto">
                      <BuySharesForm offeringId={o.id} pricePerShare={o.pricePerShare} remaining={remaining} providers={providers} />
                    </div>
                  </CardBody>
                </Card>
              )
            })}
          </div>
        )}
      </section>
      <section aria-labelledby="my-shares">
        <h2 id="my-shares" className="mb-3 text-lg font-semibold">
          {f.mine}
        </h2>
        {mine.length === 0 ? (
          <EmptyState title={f.emptyMine} />
        ) : (
          <Card>
            <Table>
              <thead>
                <tr>
                  <Th>{f.table.property}</Th>
                  <Th className="text-right">{f.table.shares}</Th>
                  <Th className="text-right">{f.table.percent}</Th>
                  <Th className="text-right">{f.table.invested}</Th>
                  <Th className="text-right">{f.table.income}</Th>
                  <Th>{f.table.status}</Th>
                </tr>
              </thead>
              <tbody>
                {mine.map((s) => {
                  const invested = s.shares * s.offering.pricePerShare
                  return (
                    <tr key={s.offering.id}>
                      <Td className="font-medium">
                        <Link href={`/mulklar/${s.propertyId}`} className="hover:underline">
                          {s.title}
                        </Link>
                      </Td>
                      <Td className="text-right tabular-nums">{s.shares}</Td>
                      <Td className="text-right tabular-nums">{formatNumber((s.shares / s.offering.totalShares) * 100, 2)}%</Td>
                      <Td className="text-right tabular-nums">{formatMoney(invested, locale)}</Td>
                      <Td className="text-right tabular-nums">{formatMoney((invested * s.offering.expectedYieldPercent) / 100, locale)}</Td>
                      <Td>
                        <Badge tone={s.offering.status === 'open' ? 'brand' : s.offering.status === 'funded' ? 'success' : 'neutral'}>{f.status[s.offering.status]}</Badge>
                      </Td>
                    </tr>
                  )
                })}
              </tbody>
            </Table>
          </Card>
        )}
      </section>
    </>
  )
}
