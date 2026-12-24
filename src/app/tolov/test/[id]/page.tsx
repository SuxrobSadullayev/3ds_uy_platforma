import { notFound } from 'next/navigation'
import { TestPaymentActions } from '@/components/payments/test-payment-actions'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { safeNext } from '@/lib/auth/roles'
import { getDb, schema } from '@/lib/db'
import { formatDateTime, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { testPaymentsEnabled } from '@/lib/services/payments'
import { uuid } from '@/lib/validation/common'
import { and, eq } from 'drizzle-orm'

export const metadata = { title: "Test to'lov", robots: { index: false } }

export default async function TestGatewayPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ return?: string }> }) {
  if (!testPaymentsEnabled()) notFound()
  const { id } = await params
  const { return: ret } = await searchParams
  const returnPath = safeNext(ret) ?? undefined
  const user = await requirePageUser()
  if (!uuid.safeParse(id).success) notFound()
  const [p] = await getDb()
    .select()
    .from(schema.payments)
    .where(and(eq(schema.payments.id, id), eq(schema.payments.userId, user.id), eq(schema.payments.provider, 'manual')))
    .limit(1)
  if (!p) notFound()
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const pt = t.deals.payments
  return (
    <Card>
      <CardHeader title={pt.testTitle} description={pt.testWarning} />
      <CardBody className="flex flex-col gap-5">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted">{pt.purpose}</dt>
          <dd>{pt.purposes[p.purpose]}</dd>
          <dt className="text-muted">{pt.amount}</dt>
          <dd className="text-lg font-semibold tabular-nums">{formatMoney(p.amount, locale)}</dd>
          <dt className="text-muted">{pt.status_}</dt>
          <dd>
            <Badge tone={p.status === 'paid' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'}>{pt.status[p.status]}</Badge>
          </dd>
          <dt className="text-muted">{pt.createdAt}</dt>
          <dd>{formatDateTime(p.createdAt, locale)}</dd>
          <dt className="text-muted">{pt.paymentId}</dt>
          <dd className="break-all font-mono text-xs">{p.id}</dd>
        </dl>
        {p.status === 'pending' ? <TestPaymentActions paymentId={p.id} returnPath={returnPath} /> : <p role="status" className="text-sm text-muted">{pt.alreadyFinal}</p>}
      </CardBody>
    </Card>
  )
}
