import { Download } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, CardHeader, EmptyState, PageHeader, Stat } from '@/components/ui/card'
import { Field, Input } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { parseReportRange } from '@/lib/auction/report'
import { upliftPercent } from '@/lib/auction/rules'
import { formatMoneyShort, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { getOperatorReport } from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

export default async function OperatorReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await requirePageUser('state_operator')
  const [{ from, to }, t, locale] = await Promise.all([searchParams, getT(), getLocale()])
  const range = parseReportRange(from, to, new Date())
  const report = await getOperatorReport(user, range.from, range.to)
  const r = t.operator.reports
  const tot = report.totals
  const exportHref = `/davlat-operator/hisobotlar/eksport?${new URLSearchParams({ from: range.fromInput, to: range.toInput })}`
  return (
    <>
      <PageHeader
        title={r.title}
        description={r.subtitle}
        actions={
          <ButtonLink href={exportHref} variant="outline" prefetch={false}>
            <Download aria-hidden />
            {r.export}
          </ButtonLink>
        }
      />
      <form method="get" className="mb-2 flex flex-wrap items-end gap-3">
        <Field id="from" label={r.from}>
          <Input id="from" name="from" type="date" defaultValue={range.fromInput} />
        </Field>
        <Field id="to" label={r.to}>
          <Input id="to" name="to" type="date" defaultValue={range.toInput} />
        </Field>
        <Button type="submit" variant="outline">
          {r.apply}
        </Button>
      </form>
      <p className="mb-6 text-xs text-muted">{r.rangeNote}</p>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={r.totals.auctions} value={tot.auctions} hint={`${r.totals.bids}: ${tot.bids}`} />
        <Stat label={r.totals.sold} value={tot.sold} />
        <Stat
          label={r.totals.soldValue}
          value={formatMoneyShort(tot.soldValue, locale)}
          hint={`${r.totals.startingValue}: ${formatMoneyShort(tot.startingValue, locale)}`}
        />
        <Stat label={r.totals.uplift} value={`${formatNumber(upliftPercent(tot.soldValue, tot.startingValue))}%`} />
        <Stat label={r.totals.participants} value={tot.participants} hint={`${r.totals.avgParticipants}: ${formatNumber(tot.avgParticipants)}`} />
      </div>

      <Card>
        <CardHeader title={r.byMonth} />
        {report.byMonth.length === 0 ? (
          <div className="p-5">
            <EmptyState title={r.empty} />
          </div>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>{r.columns.month}</Th>
                <Th className="text-right">{r.columns.created}</Th>
                <Th className="text-right">{r.columns.sold}</Th>
                <Th className="text-right">{r.columns.soldValue}</Th>
                <Th className="text-right">{r.columns.startingValue}</Th>
                <Th className="text-right">{r.columns.uplift}</Th>
              </tr>
            </thead>
            <tbody>
              {report.byMonth.map((m) => (
                <tr key={m.month}>
                  <Td className="font-medium tabular-nums">{m.month}</Td>
                  <Td className="text-right tabular-nums">{m.created}</Td>
                  <Td className="text-right tabular-nums">{m.finalized}</Td>
                  <Td className="text-right tabular-nums whitespace-nowrap">{formatMoneyShort(m.soldValue, locale)}</Td>
                  <Td className="text-right tabular-nums whitespace-nowrap">{formatMoneyShort(m.startingValue, locale)}</Td>
                  <Td className="text-right tabular-nums">{formatNumber(upliftPercent(m.soldValue, m.startingValue))}%</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  )
}
