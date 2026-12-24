import { CheckCircle2, Circle, Download, Eye, XCircle } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { CancelDealButton, ConfirmHandoverButton } from '@/components/deals/deal-actions'
import { DealStatusBadge } from '@/components/deals/deal-status-badge'
import { PayEscrowForm } from '@/components/deals/pay-escrow-form'
import { SignDocument } from '@/components/deals/sign-document'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { SIGNABLE_KINDS } from '@/lib/documents/templates'
import { fmt, formatDate, formatDateTime, formatMoney, formatNumber, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'
import { getDealForUser, type DealDetail } from '@/server/deals/queries'
import { dealNumber } from '@/server/deals/service'
import { canDo, DEAL_STEPS, stepIndex } from '@/server/deals/state'
import { eimzoApiKey, eimzoServerUrl } from '@/server/documents/eimzo'
import { enabledProviders } from '@/server/payments/providers'

export const metadata = { title: 'Bitim' }

type T = Awaited<ReturnType<typeof getT>>
type Locale = Awaited<ReturnType<typeof getLocale>>

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser()
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, locale, data] = await Promise.all([getT(), getLocale(), getDealForUser(id, user)])
  if (!data) notFound()
  const d = t.deals
  const { deal, role } = data
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/bitimlar" className="text-brand-600 hover:underline dark:text-brand-200">
          ← {d.title}
        </Link>
      </p>
      <PageHeader
        title={fmt(d.detail.title, { number: dealNumber(deal.id) })}
        description={fmt(d.detail.yourRole, { role: d.roles[role] })}
        actions={<DealStatusBadge status={deal.status} label={d.status[deal.status]} />}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Timeline data={data} t={t} locale={locale} />
          <Actions data={data} t={t} locale={locale} />
          <Documents data={data} t={t} locale={locale} userId={user.id} />
          <Payments data={data} t={t} locale={locale} />
        </div>
        <div className="flex flex-col gap-6">
          <Parties data={data} t={t} />
          <PropertyCard data={data} t={t} />
          <Amounts data={data} t={t} locale={locale} />
        </div>
      </div>
    </>
  )
}

type Props = { data: DealDetail; t: T; locale: Locale }

function Timeline({ data, t, locale }: Props) {
  const d = t.deals
  const { deal } = data
  const reached = stepIndex(deal.status)
  return (
    <Card>
      <CardHeader title={d.detail.timeline} />
      <CardBody>
        {deal.status === 'cancelled' ? (
          <p className="mb-4 flex items-center gap-2 font-medium text-danger">
            <XCircle className="size-5" aria-hidden />
            {d.detail.cancelled}
          </p>
        ) : null}
        <ol className="flex flex-col gap-4">
          {DEAL_STEPS.map((s, i) => {
            const done = reached >= i
            const current = reached === i
            return (
              <li key={s} className="flex gap-3" aria-current={current ? 'step' : undefined}>
                {done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden /> : <Circle className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />}
                <div>
                  <p className={done ? 'font-medium' : 'font-medium text-muted'}>
                    {d.steps[s].title}
                    <span className="sr-only"> — {current ? d.detail.current : done ? d.detail.done : ''}</span>
                  </p>
                  <p className="text-sm text-muted">{d.steps[s].text}</p>
                  {s === 'initiated' ? <p className="text-xs text-muted">{formatDateTime(deal.createdAt, locale)}</p> : null}
                  {s === 'completed' && deal.completedAt ? <p className="text-xs text-muted">{formatDateTime(deal.completedAt, locale)}</p> : null}
                </div>
              </li>
            )
          })}
        </ol>
      </CardBody>
    </Card>
  )
}

async function Actions({ data, t, locale }: Props) {
  const d = t.deals
  const { deal, role } = data
  const escrowPaid = data.payments.some((p) => p.status === 'paid')
  const refunded = data.payments.some((p) => p.status === 'refunded')
  const contract = data.documents.find((x) => x.doc.kind === 'sale_contract')
  const iSigned = (role === 'buyer' && deal.buyerSignedAt) || (role === 'seller' && deal.sellerSignedAt)
  const providers = canDo('payEscrow', deal.status, role) ? await enabledProviders() : []
  const items: ReactNode[] = []

  if (canDo('payEscrow', deal.status, role)) {
    items.push(<PayEscrowForm key="pay" dealId={deal.id} providers={providers} amountLabel={formatMoney(deal.amount, locale)} />)
  } else if (deal.status === 'initiated') {
    items.push(<p key="w" className="text-sm text-muted">{d.actions.waitEscrow}</p>)
  }
  if (deal.status === 'escrow_funded') {
    items.push(
      <p key="sign" className="text-sm text-muted">
        {contract && (role === 'buyer' || role === 'seller') && !iSigned ? d.actions.signContract : d.actions.waitSign}
      </p>,
    )
  }
  if (canDo('confirmHandover', deal.status, role)) items.push(<ConfirmHandoverButton key="handover" dealId={deal.id} />)
  else if (deal.status === 'signed') items.push(<p key="wh" className="text-sm text-muted">{d.actions.waitHandover}</p>)
  if (deal.status === 'completed') items.push(<p key="done" className="font-medium text-success">{d.steps.completed.text}</p>)
  if (deal.status === 'cancelled' && refunded) {
    items.push(
      <p key="refund" role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
        {d.detail.refundNotice}
      </p>,
    )
  }
  if (canDo('cancel', deal.status, role)) {
    items.push(
      <div key="cancel">
        <CancelDealButton dealId={deal.id} escrowPaid={escrowPaid} />
      </div>,
    )
  }
  if (items.length === 0) return null
  return (
    <Card>
      <CardHeader title={d.detail.actions} />
      <CardBody className="flex flex-col gap-4">{items}</CardBody>
    </Card>
  )
}

function Documents({ data, t, locale, userId }: Props & { userId: string }) {
  const d = t.deals
  const { deal, role } = data
  const eimzoEnabled = eimzoServerUrl() !== null
  const apiKey = eimzoEnabled ? eimzoApiKey() : null
  return (
    <Card>
      <CardHeader title={d.detail.documents} />
      <CardBody>
        {data.documents.length === 0 ? (
          <p className="text-sm text-muted">{d.detail.noDocuments}</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.documents.map(({ doc, signatures }) => {
              const signable = SIGNABLE_KINDS.includes(doc.kind)
              const signedByMe = signatures.some((s) => s.userId === userId)
              const canSign =
                signable &&
                (role === 'buyer' || role === 'seller') &&
                !signedByMe &&
                (doc.kind === 'sale_contract' ? deal.status === 'escrow_funded' : deal.status === 'completed')
              return (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{d.documents.kinds[doc.kind]}</p>
                    <p className="text-xs text-muted">
                      {doc.title} · {formatDate(doc.createdAt, locale)}
                    </p>
                    {signable ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Badge tone={signatures.length >= 2 ? 'success' : 'warning'}>{fmt(d.documents.signedCount, { n: signatures.length, total: 2 })}</Badge>
                        {signedByMe ? <Badge tone="success">{d.documents.signedByYou}</Badge> : null}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/bitimlar/hujjat/${doc.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-brand-600 hover:bg-surface-2 dark:text-brand-200">
                      <Eye className="size-4" aria-hidden />
                      {d.documents.view}
                    </Link>
                    <a href={`/api/documents/${doc.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-brand-600 hover:bg-surface-2 dark:text-brand-200">
                      <Download className="size-4" aria-hidden />
                      {d.documents.download}
                    </a>
                    {canSign ? <SignDocument documentId={doc.id} sha256={doc.sha256} eimzoEnabled={eimzoEnabled} eimzoApiKey={apiKey} /> : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}

function Payments({ data, t, locale }: Props) {
  const p = t.deals.payments
  return (
    <Card>
      <CardHeader title={t.deals.detail.payments} />
      <CardBody>
        {data.payments.length === 0 ? (
          <p className="text-sm text-muted">{t.deals.detail.noPayments}</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.payments.map((pay) => (
              <li key={pay.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  {fmt(t.deals.detail.paymentRow, { amount: formatMoney(pay.amount, locale), provider: p.providers[pay.provider] })}
                  <span className="block text-xs text-muted">{formatDateTime(pay.paidAt ?? pay.createdAt, locale)}</span>
                </span>
                <Badge tone={pay.status === 'paid' ? 'success' : pay.status === 'pending' ? 'warning' : 'danger'}>{p.status[pay.status]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}

function Parties({ data, t }: Omit<Props, 'locale'>) {
  const d = t.deals
  const party = (label: string, u: { fullName: string; phone: string | null; email?: string | null; kycStatus?: string }) => (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="font-medium">{u.fullName}</dd>
      {u.phone ? <dd className="text-sm text-muted">{formatPhone(u.phone)}</dd> : null}
      {u.email ? <dd className="text-sm text-muted">{u.email}</dd> : null}
      {u.kycStatus ? (
        <dd className="mt-1">
          <Badge tone={u.kycStatus === 'verified' ? 'success' : 'neutral'}>{u.kycStatus === 'verified' ? d.detail.kycVerified : d.detail.kycMissing}</Badge>
        </dd>
      ) : null}
    </div>
  )
  return (
    <Card>
      <CardHeader title={d.detail.parties} />
      <CardBody>
        <dl className="flex flex-col gap-4">
          {party(d.roles.seller, data.seller)}
          {party(d.roles.buyer, data.buyer)}
          {data.realtor ? party(d.roles.realtor, data.realtor) : null}
        </dl>
      </CardBody>
    </Card>
  )
}

function PropertyCard({ data, t }: Omit<Props, 'locale'>) {
  const d = t.deals.detail
  const p = data.property
  return (
    <Card>
      <CardHeader title={d.property} />
      <CardBody className="flex flex-col gap-1 text-sm">
        <p className="font-medium">{p.title}</p>
        <p className="text-muted">
          {t.common.propertyTypes[p.type]} · {formatNumber(p.areaM2, 2)} {t.common.units.m2} · {p.rooms} {t.common.units.rooms}
        </p>
        <p className="text-muted">
          {p.region}, {p.district}, {p.address}
        </p>
        <p className="text-muted">
          {d.cadastral}: {p.cadastralNumber ?? d.notSpecified}
        </p>
        <Link href={`/mulklar/${p.id}`} className="mt-2 text-brand-600 hover:underline dark:text-brand-200">
          {d.viewProperty}
        </Link>
      </CardBody>
    </Card>
  )
}

function Amounts({ data, t, locale }: Props) {
  const d = t.deals.detail
  const { deal } = data
  const payout = deal.amount - deal.commissionAmount - deal.realtorCommissionAmount
  const row = (label: string, value: number, strong = false) => (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`tabular-nums ${strong ? 'font-semibold' : ''}`}>{formatMoney(value, locale)}</dd>
    </div>
  )
  return (
    <Card>
      <CardHeader title={d.amounts} />
      <CardBody>
        <dl className="flex flex-col gap-2">
          {row(d.amount, deal.amount, true)}
          {row(fmt(d.commission, { p: formatNumber(deal.commissionPercent, 2) }), deal.commissionAmount)}
          {deal.realtorCommissionAmount > 0 ? row(d.realtorCommission, deal.realtorCommissionAmount) : null}
          <div className="my-1 border-t border-border" />
          {row(d.sellerPayout, payout, true)}
        </dl>
        <p className="mt-3 text-xs text-muted">{d.commissionNote}</p>
      </CardBody>
    </Card>
  )
}
