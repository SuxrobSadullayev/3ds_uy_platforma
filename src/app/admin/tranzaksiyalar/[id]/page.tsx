import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { ActionForm } from '@/components/admin/action-form'
import { statusTone } from '@/components/admin/tones'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/card'
import { Field, Textarea } from '@/components/ui/form'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDateTime, formatMoney, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'
import { refundPayment } from '@/server/admin/actions'
import { getPayment } from '@/server/admin/queries'

export default async function AdminPaymentDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser('super_admin')
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, locale, row] = await Promise.all([getT(), getLocale(), getPayment(id)])
  if (!row) notFound()
  const { payment: p } = row
  const x = t.admin.tx
  const none = t.admin.common.none
  const items: [string, ReactNode][] = [
    [x.amount, <span key="a" className="font-semibold tabular-nums">{formatMoney(p.amount, locale)}</span>],
    [x.purpose, t.admin.purposes[p.purpose]],
    [x.provider, t.admin.providers[p.provider]],
    [x.status, <Badge key="s" tone={statusTone(p.status)}>{t.admin.paymentStatus[p.status]}</Badge>],
    [x.user, <span key="u"><Link href={`/admin/foydalanuvchilar/${p.userId}`} className="hover:underline">{row.userName}</Link> · {row.userEmail}{row.userPhone ? ` · ${formatPhone(row.userPhone)}` : ''}</span>],
    [x.reference, <code key="r" className="font-mono text-xs break-all">{p.referenceId}</code>],
    [x.providerTx, p.providerTxId ? <code key="tx" className="font-mono text-xs break-all">{p.providerTxId}</code> : none],
    [x.created, formatDateTime(p.createdAt, locale)],
    [x.paidAt, p.paidAt ? formatDateTime(p.paidAt, locale) : none],
  ]
  return (
    <>
      <Link href="/admin/tranzaksiyalar" className="mb-3 inline-block text-sm text-muted hover:text-fg">← {t.admin.common.back}</Link>
      <PageHeader title={x.paymentTitle} description={<code className="font-mono text-xs">{p.id}</code>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardBody>
            <dl>
              {items.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-border py-2 text-sm last:border-0">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right">{value}</dd>
                </div>
              ))}
            </dl>
            {p.providerMeta ? (
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer text-muted">{x.meta}</summary>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-surface-2 p-3 text-xs">{JSON.stringify(p.providerMeta, null, 2)}</pre>
              </details>
            ) : null}
          </CardBody>
        </Card>
        {p.status === 'paid' ? (
          <Card>
            <CardHeader title={x.refund} />
            <CardBody>
              <p className="mb-3 text-sm text-muted">{x.refundHint}</p>
              <ActionForm action={refundPayment} hidden={{ paymentId: p.id }} submitLabel={x.refund} variant="danger" confirm={x.refundConfirm} success={x.refunded}>
                <Field id="note" label={x.refundNote}>
                  <Textarea id="note" name="note" required minLength={3} maxLength={1000} />
                </Field>
              </ActionForm>
            </CardBody>
          </Card>
        ) : null}
      </div>
    </>
  )
}
