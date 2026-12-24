import Link from 'next/link'
import { MORTGAGE_STATUS_TONE } from '@/components/bank/tones'
import { ActionButton } from '@/components/realtor/action-button'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, EmptyState, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDateTime, formatMoney, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { monthlyPayment } from '@/lib/mortgage/calc'
import { MORTGAGE_STATUSES, WITHDRAWABLE_STATUSES } from '@/lib/mortgage/rules'
import { withdrawApplication } from '@/server/mortgage/actions'
import { myApplications } from '@/server/mortgage/queries'

export const metadata = { title: 'Mening ipoteka arizalarim' }

export default async function MyMortgageApplicationsPage() {
  const user = await requirePageUser()
  const [t, locale, apps] = await Promise.all([getT(), getLocale(), myApplications(user.id)])
  const my = t.bank.myApps
  const a = t.bank.apps
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <PageHeader title={my.title} description={my.subtitle} />
      {apps.length === 0 ? (
        <EmptyState title={my.empty} action={<ButtonLink href="/ipoteka">{my.emptyAction}</ButtonLink>} />
      ) : (
        <ul className="flex flex-col gap-4">
          {apps.map((app) => {
            const loan = app.propertyPrice - app.downPayment
            const rate = app.approvedRatePercent ?? app.productRate
            return (
              <li key={app.id}>
                <Card>
                  <CardBody className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-semibold">
                          {app.bankName} — {app.productName}
                        </h2>
                        {app.propertyId && app.propertyTitle ? (
                          <Link href={`/mulklar/${app.propertyId}`} className="text-sm text-brand-600 hover:underline dark:text-brand-200">
                            {app.propertyTitle}
                          </Link>
                        ) : null}
                      </div>
                      <Badge tone={MORTGAGE_STATUS_TONE[app.status]}>{t.bank.status[app.status]}</Badge>
                    </div>
                    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                      <div>
                        <dt className="text-muted">{a.loan}</dt>
                        <dd className="font-medium">{formatMoney(loan, locale)}</dd>
                      </div>
                      <div>
                        <dt className="text-muted">{a.term}</dt>
                        <dd className="font-medium">{fmt(a.months, { n: app.termMonths })}</dd>
                      </div>
                      <div>
                        <dt className="text-muted">{app.approvedRatePercent !== null ? my.approvedRate : a.rate}</dt>
                        <dd className="font-medium">{formatNumber(rate, 2)}%</dd>
                      </div>
                      <div>
                        <dt className="text-muted">{my.monthly}</dt>
                        <dd className="font-medium">{formatMoney(monthlyPayment(loan, rate, app.termMonths), locale)}</dd>
                      </div>
                    </dl>
                    {app.decisionNote ? (
                      <p className="rounded-lg bg-surface-2 p-3 text-sm">
                        <span className="font-medium">{my.bankNote}:</span> {app.decisionNote}
                      </p>
                    ) : null}
                    <div>
                      <h3 className="text-sm font-medium">{my.timeline}</h3>
                      <ol className="mt-2 flex flex-col gap-2 border-l-2 border-border pl-4">
                        {app.timeline.map((e, i) => {
                          const status = MORTGAGE_STATUSES.find((s) => s === e.status)
                          return (
                            <li key={i} className="relative text-sm">
                              <span className="absolute -left-[1.4rem] top-1.5 size-2.5 rounded-full bg-brand-600" aria-hidden />
                              <span className="font-medium">{status ? t.bank.status[status] : e.status}</span>{' '}
                              <time dateTime={e.at.toISOString()} className="text-muted">
                                {formatDateTime(e.at, locale)}
                              </time>
                            </li>
                          )
                        })}
                      </ol>
                    </div>
                    {WITHDRAWABLE_STATUSES.includes(app.status) ? (
                      <div>
                        <ActionButton action={withdrawApplication} input={{ id: app.id }} confirm={my.withdrawConfirm} variant="outline" size="sm">
                          {my.withdraw}
                        </ActionButton>
                      </div>
                    ) : null}
                  </CardBody>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
