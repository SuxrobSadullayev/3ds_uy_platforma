import type { Metadata } from 'next'
import Link from 'next/link'
import { DeleteHoldingButton } from '@/components/investor/action-buttons'
import { GrowthText } from '@/components/investor/growth-text'
import { PortfolioChart } from '@/components/investor/portfolio-chart'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { FormSuccess } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { percentChange } from '@/lib/avm/model'
import { fmt, formatDate, formatMoney, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { getPortfolio } from '@/server/investor/queries'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).investor.portfolio.title }
}

export default async function PortfolioPage({ searchParams }: { searchParams: Promise<{ sotuv?: string }> }) {
  const user = await requirePageUser('investor')
  const [t, locale, portfolio, sp] = await Promise.all([getT(), getLocale(), getPortfolio(user.id), searchParams])
  const tp = t.investor.portfolio
  const growth = percentChange(portfolio.valuedCost, portfolio.totalValue)
  return (
    <>
      <PageHeader title={tp.title} description={tp.subtitle} actions={<ButtonLink href="/investor/portfel/yangi">{tp.add}</ButtonLink>} />
      {sp.sotuv ? (
        <div className="mb-4">
          <FormSuccess message={tp.resaleSubmitted} />
        </div>
      ) : null}
      {portfolio.holdings.length === 0 ? (
        <EmptyState title={tp.emptyTitle} text={tp.emptyText} action={<ButtonLink href="/investor/portfel/yangi">{tp.add}</ButtonLink>} />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={tp.holdingsCount} value={portfolio.holdings.length} />
            <Stat label={tp.invested} value={formatMoney(portfolio.totalCost, locale)} />
            <Stat
              label={tp.currentValue}
              value={formatMoney(portfolio.totalValue, locale)}
              hint={portfolio.unvalued > 0 ? fmt(tp.partialValue, { n: portfolio.unvalued }) : undefined}
            />
            <Stat label={tp.growth} value={<GrowthText value={growth} />} />
          </div>
          <Card>
            <CardHeader title={tp.chartTitle} />
            <CardBody>
              <PortfolioChart rows={portfolio.holdings.map((h) => ({ name: h.title.length > 18 ? `${h.title.slice(0, 17)}…` : h.title, cost: h.cost, value: h.currentValue }))} />
            </CardBody>
          </Card>
          <Card>
            <Table>
              <thead>
                <tr>
                  <Th>{tp.table.title}</Th>
                  <Th>{tp.table.location}</Th>
                  <Th className="text-right">{tp.table.area}</Th>
                  <Th>{tp.table.purchase}</Th>
                  <Th className="text-right">{tp.table.share}</Th>
                  <Th className="text-right">{tp.table.cost}</Th>
                  <Th className="text-right">{tp.table.value}</Th>
                  <Th className="text-right">{tp.table.growth}</Th>
                  <Th>{tp.table.actions}</Th>
                </tr>
              </thead>
              <tbody>
                {portfolio.holdings.map((h) => (
                  <tr key={h.id}>
                    <Td className="font-medium">
                      {h.propertyId ? (
                        <Link href={`/mulklar/${h.propertyId}`} className="hover:underline">
                          {h.title}
                        </Link>
                      ) : (
                        h.title
                      )}
                      {h.resaleListed ? (
                        <Badge tone="brand" className="ml-2">
                          {tp.listed}
                        </Badge>
                      ) : null}
                    </Td>
                    <Td className="text-muted">
                      {h.district}, {h.region}
                    </Td>
                    <Td className="text-right tabular-nums">
                      {formatNumber(h.areaM2)} {t.common.units.m2}
                    </Td>
                    <Td className="tabular-nums">{formatDate(h.purchaseDate, locale)}</Td>
                    <Td className="text-right tabular-nums">{formatNumber(h.sharePercent, 2)}%</Td>
                    <Td className="text-right tabular-nums">{formatMoney(h.cost, locale)}</Td>
                    <Td className="text-right tabular-nums">{h.currentValue === null ? <span className="text-muted">{tp.notValued}</span> : formatMoney(h.currentValue, locale)}</Td>
                    <Td className="text-right">
                      <GrowthText value={h.growthPercent} />
                    </Td>
                    <Td>
                      <div className="flex flex-wrap items-center gap-1">
                        <ButtonLink href={`/investor/portfel/${h.id}`} variant="ghost" size="sm">
                          {tp.edit}
                        </ButtonLink>
                        {!h.resaleListed ? (
                          <ButtonLink href={`/investor/portfel/${h.id}/sotish`} variant="ghost" size="sm">
                            {tp.sell}
                          </ButtonLink>
                        ) : null}
                        <DeleteHoldingButton id={h.id} label={tp.delete} confirmText={tp.deleteConfirm} />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
      )}
    </>
  )
}
