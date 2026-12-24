import { Button, ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { PERIODS, periodRange, tashkentDateKey } from '@/lib/admin/period'
import { pickEnum, pickString } from '@/lib/admin/shape'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDate, formatMoney, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { periodReport } from '@/server/admin/queries'

type SP = Promise<Record<string, string | string[] | undefined>>

export const dynamic = 'force-dynamic'

export default async function AdminReports({ searchParams }: { searchParams: SP }) {
  await requirePageUser('super_admin')
  const sp = await searchParams
  const period = pickEnum(sp.period, PERIODS) ?? 'month'
  const date = pickString(sp.date, 10) ?? tashkentDateKey(new Date())
  const range = periodRange(period, date)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const r = t.admin.reports
  const report = range ? await periodReport(range) : null
  const qs = new URLSearchParams({ period, date }).toString()
  return (
    <>
      <PageHeader title={r.title} description={r.subtitle} />
      <form method="get" action="/admin/hisobotlar" className="mb-6 flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface p-4">
        <Field id="period" label={r.period}>
          <Select id="period" name="period" defaultValue={period}>
            {PERIODS.map((p) => <option key={p} value={p}>{r.periods[p]}</option>)}
          </Select>
        </Field>
        <Field id="date" label={r.date}>
          <Input id="date" name="date" type="date" defaultValue={date} required />
        </Field>
        <Button type="submit">{r.show}</Button>
        {report ? (
          <ButtonLink href={`/admin/hisobotlar/csv?${qs}`} variant="outline" prefetch={false}>{r.download}</ButtonLink>
        ) : null}
      </form>

      {!range || !report ? (
        <EmptyState title={r.invalid} />
      ) : (
        <>
          <p className="mb-4 font-medium">
            {r.periods[period]}: {fmt(r.range, { from: formatDate(range.start, locale), to: formatDate(new Date(range.end.getTime() - 1), locale) })}
          </p>
          <h2 className="mb-3 text-lg font-semibold">{r.financial}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={r.paymentsTotal} value={formatMoney(report.paymentsTotal, locale)} />
            <Stat label={r.commission} value={formatMoney(report.commission, locale)} />
            <Stat label={r.dealsVolume} value={formatMoney(report.dealsVolume, locale)} />
            <Stat label={r.auctionsSoldValue} value={formatMoney(report.auctionsSoldValue, locale)} />
          </div>
          <h2 className="mt-6 mb-3 text-lg font-semibold">{r.operational}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Stat label={r.newUsers} value={formatNumber(report.newUsers, 0)} />
            <Stat label={r.listingsPublished} value={formatNumber(report.listingsPublished, 0)} />
            <Stat label={r.dealsCompleted} value={formatNumber(report.dealsCompleted, 0)} />
            <Stat label={r.auctionsHeld} value={formatNumber(report.auctionsHeld, 0)} />
            <Stat label={r.auctionsSold} value={formatNumber(report.auctionsSold, 0)} />
          </div>
          <Card className="mt-6">
            <CardHeader title={r.paymentsByPurpose} />
            <CardBody className="p-0">
              <Table>
                <thead>
                  <tr>
                    <Th>{t.admin.tx.purpose}</Th>
                    <Th className="text-right">{t.admin.common.count}</Th>
                    <Th className="text-right">{t.admin.common.amount}</Th>
                  </tr>
                </thead>
                <tbody>
                  {report.byPurpose.map((p) => (
                    <tr key={p.purpose}>
                      <Td>{t.admin.purposes[p.purpose]}</Td>
                      <Td className="text-right tabular-nums">{formatNumber(p.count, 0)}</Td>
                      <Td className="text-right tabular-nums">{formatMoney(p.sum, locale)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </>
      )}
    </>
  )
}
