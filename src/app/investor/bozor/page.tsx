import type { Metadata } from 'next'
import { GrowthText } from '@/components/investor/growth-text'
import { MarketChart } from '@/components/investor/market-chart'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader } from '@/components/ui/card'
import { Field, Select } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { propertyType, type PropertyType } from '@/lib/db/schema'
import { formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { REGIONS } from '@/lib/validation/common'
import { marketStats } from '@/server/avm/service'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).investor.market.title }
}

const isType = (v: unknown): v is PropertyType => typeof v === 'string' && (propertyType.enumValues as readonly string[]).includes(v)
const isRegion = (v: unknown): v is (typeof REGIONS)[number] => typeof v === 'string' && (REGIONS as readonly string[]).includes(v)

export default async function MarketPage({ searchParams }: { searchParams: Promise<{ type?: string; region?: string }> }) {
  const sp = await searchParams
  const type = isType(sp.type) ? sp.type : 'apartment'
  const region = isRegion(sp.region) ? sp.region : undefined
  const [t, locale, stats] = await Promise.all([getT(), getLocale(), marketStats({ type, region })])
  const m = t.investor.market
  const withData = stats.districts.filter((d) => d.latestPpm2 !== null)
  const chartSeries = withData.slice(0, 3).map((d) => ({ name: d.district, points: d.series.map((s) => ({ month: s.month, value: s.medianPpm2 })) }))
  const topGrowing = withData.filter((d) => d.growthPercent !== null).sort((a, b) => (b.growthPercent ?? 0) - (a.growthPercent ?? 0)).slice(0, 5)
  return (
    <>
      <PageHeader title={m.title} description={m.subtitle} />
      <form method="get" className="mb-6 flex flex-wrap items-end gap-3">
        <Field id="m-type" label={m.type}>
          <Select id="m-type" name="type" defaultValue={type}>
            {propertyType.enumValues.map((v) => (
              <option key={v} value={v}>
                {t.common.propertyTypes[v]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="m-region" label={m.region}>
          <Select id="m-region" name="region" defaultValue={region ?? ''}>
            <option value="">{m.allRegions}</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" variant="outline">
          {m.apply}
        </Button>
      </form>
      {withData.length === 0 ? (
        <EmptyState title={m.emptyTitle} text={m.emptyText} />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title={m.chartTitle} description={m.chartHint} />
              <CardBody>
                <MarketChart series={chartSeries} months={stats.months} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader title={m.topGrowing} />
              <CardBody>
                {topGrowing.length === 0 ? (
                  <p className="text-sm text-muted">{t.common.empty}</p>
                ) : (
                  <ol className="flex flex-col gap-3">
                    {topGrowing.map((d) => (
                      <li key={`${d.region}-${d.district}`} className="flex items-center justify-between gap-2 text-sm">
                        <span>
                          <span className="font-medium">{d.district}</span>
                          <span className="block text-xs text-muted">{d.region}</span>
                        </span>
                        <GrowthText value={d.growthPercent} />
                      </li>
                    ))}
                  </ol>
                )}
              </CardBody>
            </Card>
          </div>
          <Card>
            <CardHeader title={m.tableTitle} />
            <Table>
              <thead>
                <tr>
                  <Th>{m.table.district}</Th>
                  <Th>{m.table.region}</Th>
                  <Th className="text-right">{m.table.ppm2}</Th>
                  <Th className="text-right">{m.table.growth}</Th>
                  <Th className="text-right">{m.table.listings}</Th>
                  <Th className="text-right">{m.table.samples}</Th>
                </tr>
              </thead>
              <tbody>
                {stats.districts.map((d) => (
                  <tr key={`${d.region}-${d.district}`}>
                    <Td className="font-medium">{d.district}</Td>
                    <Td className="text-muted">{d.region}</Td>
                    <Td className="text-right tabular-nums">{d.latestPpm2 === null ? '—' : formatMoney(d.latestPpm2, locale)}</Td>
                    <Td className="text-right">
                      <GrowthText value={d.growthPercent} />
                    </Td>
                    <Td className="text-right tabular-nums">{d.activeListings}</Td>
                    <Td className="text-right tabular-nums">{d.samples}</Td>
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
