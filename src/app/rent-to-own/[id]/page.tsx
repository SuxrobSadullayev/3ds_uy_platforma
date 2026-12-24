import { enabledProviders } from '@/server/payments/providers'
import { ArrowLeft, FileText } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionButton } from '@/components/realtor/action-button'
import { R2oPayForm } from '@/components/r2o/pay-form'
import { R2oApproveForm, R2oCancelForm, R2oExtendForm } from '@/components/r2o/seller-forms'
import { INSTALLMENT_TONE, R2O_STATUS_TONE } from '@/components/r2o/tones'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader, EmptyState } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDate, formatDateTime, formatMoney, formatPhone } from '@/lib/format'
import { SIGNABLE_KINDS } from '@/lib/documents/templates'
import { getLocale, getT } from '@/lib/i18n/server'
import { buildR2oSchedule, buyoutAfter, equityPerPayment } from '@/lib/r2o/schedule'
import { uuid } from '@/lib/validation/common'
import { cancelAgreement, completePurchase, requestBuyout } from '@/server/r2o/actions'
import { agreementDetail } from '@/server/r2o/queries'
import { listDocuments } from '@/server/documents/service'

export const metadata = { title: 'Rent-to-Own shartnomasi' }

export default async function R2oAgreementPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser()
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, locale, data] = await Promise.all([getT(), getLocale(), agreementDetail(id, user)])
  if (!data) notFound()
  const { agreement: a, property, tenant, seller, installments, payments, isTenant, isSeller } = data
  const docs = await listDocuments(a.id)
  const d = t.r2o.detail
  const live = a.status === 'active' || a.status === 'extended'
  const paid = installments.filter((i) => i.status === 'paid').length
  const credit = equityPerPayment(a.monthlyPayment, a.equityPercent)
  const equity = Math.min(a.lockedPrice, credit * paid)
  const remaining = buyoutAfter(a.lockedPrice, a.monthlyPayment, a.equityPercent, paid)
  const projection = buildR2oSchedule({ lockedPrice: a.lockedPrice, monthlyPayment: a.monthlyPayment, equityPercent: a.equityPercent, termMonths: a.termMonths, startDate: a.startDate })
  const next = installments.find((i) => i.status !== 'paid')
  const termDone = live && installments.length > 0 && !next
  const back = isTenant ? '/rent-to-own/mening' : '/rent-to-own/shartnomalar'
  const party = (label: string, p: typeof tenant) =>
    p ? (
      <div>
        <dt className="text-sm text-muted">{label}</dt>
        <dd className="font-medium">{p.fullName}</dd>
        <dd className="text-sm text-muted">
          {p.phone ? <a href={`tel:${p.phone}`}>{formatPhone(p.phone)}</a> : null} {p.email}
        </dd>
        <dd className="mt-1">
          <Badge tone={p.kycStatus === 'verified' ? 'success' : 'warning'}>
            {d.kyc}: {p.kycStatus === 'verified' ? d.kycVerified : d.kycMissing}
          </Badge>
        </dd>
      </div>
    ) : null
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <Link href={back} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden />
        {t.common.actions.back}
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{d.title}</h1>
        <Badge tone={R2O_STATUS_TONE[a.status]}>{t.r2o.status[a.status]}</Badge>
      </div>
      <Link href={`/mulklar/${property.id}`} className="text-lg font-medium text-brand-600 hover:underline dark:text-brand-200">
        {property.title}
      </Link>
      <p className="text-sm text-muted">
        {property.region}, {property.district}, {property.address}
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-sm text-muted">{d.lockedPrice}</p>
          <p className="mt-1 text-xl font-semibold">{formatMoney(a.lockedPrice, locale)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">{d.monthly}</p>
          <p className="mt-1 text-xl font-semibold">{formatMoney(a.monthlyPayment, locale)}</p>
          <p className="text-xs text-muted">
            {d.equityPercent}: {a.equityPercent}%
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">{d.paid}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">
            {paid} / {a.termMonths}
          </p>
          <p className="text-xs text-muted">
            {d.equity}: {formatMoney(equity, locale)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">{d.remaining}</p>
          <p className="mt-1 text-xl font-semibold">{formatMoney(remaining, locale)}</p>
          <p className="text-xs text-muted">
            {d.startDate}: {formatDate(a.startDate, locale)}
          </p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-6">
          {a.status === 'pending' ? (
            <Card>
              <CardBody className="flex flex-col gap-4">
                <p className="text-sm">{isSeller ? d.pendingSeller : d.pendingTenant}</p>
                {isSeller ? (
                  <>
                    {tenant?.kycStatus !== 'verified' ? (
                      <p className="text-sm text-danger" role="note">
                        {d.kycRequired}
                      </p>
                    ) : null}
                    <R2oApproveForm id={a.id} disabled={tenant?.kycStatus !== 'verified'} />
                    <R2oCancelForm id={a.id} label={d.reject} confirmText={d.cancelConfirm} />
                  </>
                ) : (
                  <div>
                    <ActionButton action={cancelAgreement} input={{ id: a.id }} confirm={d.withdrawConfirm} variant="outline" size="sm">
                      {d.withdraw}
                    </ActionButton>
                  </div>
                )}
              </CardBody>
            </Card>
          ) : null}

          {live && isTenant ? (
            <Card>
              <CardHeader title={d.payTitle} description={next ? fmt(d.payDue, { seq: next.seq, date: formatDate(next.dueDate, locale) }) : d.allPaid} />
              <CardBody className="flex flex-col gap-4">
                {next ? <R2oPayForm agreementId={a.id} providers={await enabledProviders()} amountLabel={formatMoney(next.amount, locale)} /> : null}
                <div className="rounded-lg bg-surface-2 p-4">
                  <h3 className="font-semibold">{d.buyoutTitle}</h3>
                  <p className="mt-1 text-sm">{fmt(termDone ? d.buyoutReady : d.buyoutEarly, { amount: formatMoney(remaining, locale) })}</p>
                  <div className="mt-3">
                    <ActionButton action={requestBuyout} input={{ id: a.id }} successText={d.buyoutSent} variant={termDone ? 'accent' : 'outline'} size="sm">
                      {d.buyoutRequest}
                    </ActionButton>
                  </div>
                </div>
              </CardBody>
            </Card>
          ) : null}

          {live && isSeller ? (
            <Card>
              <CardHeader title={d.sellerTitle} description={termDone ? d.sellerEnd : undefined} />
              <CardBody className="flex flex-col gap-6">
                <R2oExtendForm id={a.id} />
                <div>
                  <ActionButton
                    action={completePurchase}
                    input={{ id: a.id }}
                    confirm={fmt(d.completeConfirm, { amount: formatMoney(remaining, locale) })}
                    variant="accent"
                  >
                    {d.complete}
                  </ActionButton>
                </div>
                <R2oCancelForm id={a.id} label={d.cancel} confirmText={d.cancelConfirm} />
              </CardBody>
            </Card>
          ) : null}

          {!live && a.status !== 'pending' ? <p className="text-sm text-muted">{d.finished}</p> : null}

          <Card>
            <CardHeader title={d.schedule} />
            <CardBody className="p-0">
              <Table>
                <thead>
                  <tr>
                    <Th>{d.seq}</Th>
                    <Th>{d.dueDate}</Th>
                    <Th className="text-right">{d.amount}</Th>
                    <Th>{d.status}</Th>
                    <Th className="hidden text-right sm:table-cell">{d.equityCredit}</Th>
                    <Th className="hidden text-right md:table-cell">{d.buyoutAfter}</Th>
                  </tr>
                </thead>
                <tbody>
                  {projection.rows.map((row) => {
                    const inst = installments.find((i) => i.seq === row.seq)
                    return (
                      <tr key={row.seq} id={`i${row.seq}`}>
                        <Td className="tabular-nums">{row.seq}</Td>
                        <Td className="whitespace-nowrap">{formatDate(inst?.dueDate ?? row.dueDate, locale)}</Td>
                        <Td className="text-right whitespace-nowrap">{formatMoney(inst?.amount ?? row.amount, locale)}</Td>
                        <Td>{inst ? <Badge tone={INSTALLMENT_TONE[inst.status]}>{t.r2o.installment[inst.status]}</Badge> : <span className="text-muted">—</span>}</Td>
                        <Td className="hidden text-right whitespace-nowrap sm:table-cell">{formatMoney(row.equityCredit, locale)}</Td>
                        <Td className="hidden text-right whitespace-nowrap md:table-cell">{formatMoney(row.remainingBuyout, locale)}</Td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={d.payments} />
            <CardBody className="p-0">
              {payments.length === 0 ? (
                <div className="p-5">
                  <EmptyState title={d.paymentsEmpty} />
                </div>
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>{d.seq}</Th>
                      <Th>{d.date}</Th>
                      <Th className="text-right">{d.amount}</Th>
                      <Th>{d.provider}</Th>
                      <Th>{d.status}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <Td className="tabular-nums">{p.seq ?? '—'}</Td>
                        <Td className="whitespace-nowrap">{formatDateTime(p.paidAt ?? p.createdAt, locale)}</Td>
                        <Td className="text-right whitespace-nowrap">{formatMoney(p.amount, locale)}</Td>
                        <Td className="capitalize">{p.provider}</Td>
                        <Td>
                          <Badge tone={p.status === 'paid' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'}>{d.paymentStatus[p.status]}</Badge>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title={d.parties} />
            <CardBody>
              <dl className="flex flex-col gap-4">
                {party(d.tenant, tenant)}
                {party(d.seller, seller)}
              </dl>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title={d.documents} />
            <CardBody>
              {docs.length === 0 ? (
                <p className="text-sm text-muted">{d.documentsEmpty}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {docs.map(({ doc, signatures }) => (
                    <li key={doc.id}>
                      <Link href={`/bitimlar/hujjat/${doc.id}`} className="flex items-start gap-2 text-sm hover:underline">
                        <FileText className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                        <span>
                          {doc.title}
                          {SIGNABLE_KINDS.includes(doc.kind) ? (
                            <span className="block text-xs text-muted">{fmt(d.signatures, { n: signatures.length })}</span>
                          ) : null}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}
