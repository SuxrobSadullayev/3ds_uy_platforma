import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DecisionForm } from '@/components/bank/decision-form'
import { MORTGAGE_STATUS_TONE } from '@/components/bank/tones'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { fmt, formatDateTime, formatMoney, formatNumber, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { dti, ltv, monthlyPayment } from '@/lib/mortgage/calc'
import { uuid } from '@/lib/validation/common'
import { getApplication } from '@/server/bank/queries'
import { activeBankContext } from '@/server/bank/context'

export const metadata = { title: 'Ipoteka arizasi' }

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  )
}

export default async function BankApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await activeBankContext()
  if (!ctx) return null
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, locale, row] = await Promise.all([getT(), getLocale(), getApplication(ctx.org.id, id)])
  if (!row) notFound()
  const { application: app, product, applicant, property } = row
  const a = t.bank.apps
  const loan = app.propertyPrice - app.downPayment
  const rate = app.approvedRatePercent ?? product.annualRatePercent
  const monthly = monthlyPayment(loan, rate, app.termMonths)
  const dtiValue = dti(monthly, app.monthlyIncome)
  const ltvValue = ltv(loan, app.propertyPrice)
  const pct = (v: number | null) => (v === null ? '—' : `${formatNumber(v * 100, 1)}%`)
  return (
    <>
      <Link href="/bank/arizalar" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden />
        {a.back}
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{a.detailTitle}</h1>
        <Badge tone={MORTGAGE_STATUS_TONE[app.status]}>{t.bank.status[app.status]}</Badge>
        <span className="text-sm text-muted">{formatDateTime(app.createdAt, locale)}</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={a.applicantInfo} />
          <CardBody>
            <dl className="divide-y divide-border">
              <Row label={a.name}>{applicant.fullName}</Row>
              <Row label={a.phone}>{applicant.phone ? <a href={`tel:${applicant.phone}`}>{formatPhone(applicant.phone)}</a> : '—'}</Row>
              <Row label={a.email}>{applicant.email}</Row>
              <Row label={a.kycStatus}>
                <Badge tone={applicant.kycStatus === 'verified' ? 'success' : applicant.kycStatus === 'rejected' ? 'danger' : 'warning'}>{t.bank.kyc[applicant.kycStatus]}</Badge>
              </Row>
              <Row label={a.property}>
                {property ? (
                  <Link href={`/mulklar/${property.id}`} className="text-brand-600 hover:underline dark:text-brand-200">
                    {property.title}
                  </Link>
                ) : (
                  <span className="font-normal text-muted">{a.noProperty}</span>
                )}
              </Row>
              <Row label={a.product}>{product.name}</Row>
            </dl>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={a.numbers} />
          <CardBody>
            <dl className="divide-y divide-border">
              <Row label={a.price}>{formatMoney(app.propertyPrice, locale)}</Row>
              <Row label={a.downPayment}>{formatMoney(app.downPayment, locale)}</Row>
              <Row label={a.loan}>{formatMoney(loan, locale)}</Row>
              <Row label={a.term}>{fmt(a.months, { n: app.termMonths })}</Row>
              <Row label={a.rate}>{formatNumber(rate, 2)}%</Row>
              <Row label={a.monthly}>{formatMoney(monthly, locale)}</Row>
              <Row label={a.income}>{formatMoney(app.monthlyIncome, locale)}</Row>
              <Row label={a.dti}>
                <span className={dtiValue !== null && dtiValue > 0.5 ? 'text-danger' : undefined}>{pct(dtiValue)}</span>
              </Row>
              <Row label={a.ltv}>{pct(ltvValue)}</Row>
            </dl>
            {dtiValue !== null && dtiValue > 0.5 ? (
              <p className="mt-3 text-sm text-danger" role="note">
                {a.dtiHigh}
              </p>
            ) : null}
          </CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title={a.decision} />
          <CardBody>
            {app.decisionNote ? (
              <p className="mb-4 rounded-lg bg-surface-2 p-3 text-sm">
                <span className="font-medium">{a.note}:</span> {app.decisionNote}
              </p>
            ) : null}
            <DecisionForm id={app.id} status={app.status} defaultRate={rate} />
          </CardBody>
        </Card>
      </div>
    </>
  )
}
