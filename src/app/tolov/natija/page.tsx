import { and, eq } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import { PaymentStatus } from '@/components/payments/payment-status'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { requirePageUser, ROLE_HOME } from '@/lib/auth/rbac'
import { safeNext } from '@/lib/auth/roles'
import { getDb, schema } from '@/lib/db'
import { formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'

export const metadata = { title: "To'lov natijasi", robots: { index: false } }

export default async function PaymentResultPage({ searchParams }: { searchParams: Promise<{ paymentId?: string; return?: string }> }) {
  const user = await requirePageUser()
  const { paymentId, return: ret } = await searchParams
  if (!paymentId || !uuid.safeParse(paymentId).success) notFound()
  const [p] = await getDb()
    .select({ id: schema.payments.id, status: schema.payments.status, amount: schema.payments.amount, purpose: schema.payments.purpose, referenceId: schema.payments.referenceId })
    .from(schema.payments)
    .where(and(eq(schema.payments.id, paymentId), eq(schema.payments.userId, user.id)))
    .limit(1)
  if (!p) notFound()
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const pt = t.deals.payments
  const next = safeNext(ret) ?? (p.purpose === 'deal_escrow' ? `/bitimlar/${p.referenceId}` : ROLE_HOME[user.role])
  return (
    <Card>
      <CardHeader title={pt.resultTitle} description={`${pt.purposes[p.purpose]} · ${formatMoney(p.amount, locale)}`} />
      <CardBody className="flex flex-col items-center gap-6">
        <PaymentStatus paymentId={p.id} initial={p.status} />
        <ButtonLink href={next}>{pt.continue}</ButtonLink>
      </CardBody>
    </Card>
  )
}
