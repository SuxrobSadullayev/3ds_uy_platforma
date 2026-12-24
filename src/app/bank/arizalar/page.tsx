import Link from 'next/link'
import { MORTGAGE_STATUS_TONE } from '@/components/bank/tones'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, EmptyState, PageHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { cn } from '@/lib/cn'
import { fmt, formatDate, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { MORTGAGE_STATUSES } from '@/lib/mortgage/rules'
import { listApplications } from '@/server/bank/queries'
import { activeBankContext } from '@/server/bank/context'

export const metadata = { title: 'Arizalar' }

export default async function BankApplicationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await activeBankContext()
  if (!ctx) return null
  const sp = await searchParams
  const status = MORTGAGE_STATUSES.find((s) => s === sp.status)
  const [t, locale, apps] = await Promise.all([getT(), getLocale(), listApplications(ctx.org.id, status)])
  const a = t.bank.apps
  const tabs = [{ key: undefined, label: a.all }, ...MORTGAGE_STATUSES.map((s) => ({ key: s, label: t.bank.status[s] }))]
  return (
    <>
      <PageHeader title={a.title} description={a.subtitle} />
      <nav aria-label={a.status} className="mb-4 flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <Link
            key={tab.key ?? 'all'}
            href={tab.key ? `/bank/arizalar?status=${tab.key}` : '/bank/arizalar'}
            aria-current={tab.key === status ? 'page' : undefined}
            className={cn('rounded-full border border-border px-3 py-1 text-sm text-muted hover:text-fg', tab.key === status && 'border-brand-600 bg-brand-600 text-white hover:text-white')}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      {apps.length === 0 ? (
        <EmptyState title={a.empty} />
      ) : (
        <Card>
          <CardBody className="p-0">
            <Table>
              <thead>
                <tr>
                  <Th>{a.applicant}</Th>
                  <Th className="hidden md:table-cell">{a.product}</Th>
                  <Th className="text-right">{a.loan}</Th>
                  <Th className="hidden text-right sm:table-cell">{a.term}</Th>
                  <Th>{a.status}</Th>
                  <Th className="hidden sm:table-cell">{a.date}</Th>
                </tr>
              </thead>
              <tbody>
                {apps.map((app) => (
                  <tr key={app.id}>
                    <Td>
                      <Link href={`/bank/arizalar/${app.id}`} className="font-medium text-brand-600 hover:underline dark:text-brand-200">
                        {app.applicantName}
                      </Link>
                    </Td>
                    <Td className="hidden md:table-cell">{app.productName}</Td>
                    <Td className="text-right whitespace-nowrap">{formatMoney(app.propertyPrice - app.downPayment, locale)}</Td>
                    <Td className="hidden text-right whitespace-nowrap sm:table-cell">{fmt(a.months, { n: app.termMonths })}</Td>
                    <Td>
                      <Badge tone={MORTGAGE_STATUS_TONE[app.status]}>{t.bank.status[app.status]}</Badge>
                    </Td>
                    <Td className="hidden whitespace-nowrap text-muted sm:table-cell">{formatDate(app.createdAt, locale)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      )}
    </>
  )
}
