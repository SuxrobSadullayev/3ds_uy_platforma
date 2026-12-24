import { Card, CardBody, CardHeader, EmptyState, PageHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { activeBankContext } from '@/server/bank/context'
import { monthlyApplications, productReport } from '@/server/bank/queries'

export const metadata = { title: 'Bank hisoboti' }

export default async function BankReportsPage() {
  const ctx = await activeBankContext()
  if (!ctx) return null
  const [t, locale, byProduct, months] = await Promise.all([getT(), getLocale(), productReport(ctx.org.id), monthlyApplications(ctx.org.id)])
  const r = t.bank.reports
  const max = Math.max(1, ...months.map((m) => m.applications))
  return (
    <>
      <PageHeader title={r.title} description={r.subtitle} />
      <Card>
        <CardHeader title={r.byProduct} />
        <CardBody className="p-0">
          {byProduct.length === 0 ? (
            <div className="p-5">
              <EmptyState title={r.empty} />
            </div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>{r.product}</Th>
                  <Th className="text-right">{r.applications}</Th>
                  <Th className="text-right">{r.approved}</Th>
                  <Th className="text-right">{r.rejected}</Th>
                  <Th className="text-right">{r.volume}</Th>
                </tr>
              </thead>
              <tbody>
                {byProduct.map((p) => (
                  <tr key={p.id}>
                    <Td>{p.name}</Td>
                    <Td className="text-right tabular-nums">{p.applications}</Td>
                    <Td className="text-right tabular-nums">{p.approved}</Td>
                    <Td className="text-right tabular-nums">{p.rejected}</Td>
                    <Td className="text-right whitespace-nowrap">{formatMoney(p.volume, locale)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
      <Card className="mt-6">
        <CardHeader title={r.monthly} />
        <CardBody>
          {months.length === 0 ? (
            <EmptyState title={r.empty} />
          ) : (
            <ul className="flex flex-col gap-2">
              {months.map((m) => (
                <li key={m.month} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 text-sm">
                  <span className="tabular-nums text-muted">{m.month}</span>
                  <span className="relative h-3 rounded-full bg-surface-2" aria-hidden>
                    <span className="absolute inset-y-0 left-0 rounded-full bg-brand-200" style={{ width: `${(m.applications / max) * 100}%` }} />
                    <span className="absolute inset-y-0 left-0 rounded-full bg-accent-600" style={{ width: `${(m.approved / max) * 100}%` }} />
                  </span>
                  <span className="tabular-nums">
                    {m.applications} / {m.approved} {r.approved.toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  )
}
