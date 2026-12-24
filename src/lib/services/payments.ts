import 'server-only'
import { and, eq } from 'drizzle-orm'
import { getDb, schema, type Tx } from '@/lib/db'
import { env } from '@/lib/env'
import { getSettings } from '@/lib/services/settings'
import { fulfillPayment } from '@/server/payments/fulfillment'

export type Purpose = (typeof schema.paymentPurpose.enumValues)[number]
export type Provider = (typeof schema.paymentProvider.enumValues)[number]
export type Payment = typeof schema.payments.$inferSelect

/** Test payments (instant "paid" without a gateway) are allowed outside production only. */
export function testPaymentsEnabled(): boolean {
  return env().NODE_ENV !== 'production' || process.env.ENABLE_TEST_PAYMENTS === 'true'
}

export function availableProviders(): Provider[] {
  const e = env()
  const list: Provider[] = []
  if (e.PAYME_MERCHANT_ID && e.PAYME_SECRET_KEY) list.push('payme')
  if (e.CLICK_SERVICE_ID && e.CLICK_MERCHANT_ID && e.CLICK_SECRET_KEY) list.push('click')
  if (testPaymentsEnabled()) list.push('manual')
  return list
}

/** Creates a pending payment and returns where to send the user to pay it. */
export async function createPayment(input: {
  userId: string
  purpose: Purpose
  referenceId: string
  amount: number
  provider: Provider
  returnPath: string
}): Promise<{ payment: Payment; checkoutUrl: string }> {
  if (!availableProviders().includes(input.provider)) throw new Error(`Payment provider ${input.provider} is not configured`)
  // The admin can switch real providers off in settings; the test gateway is governed by testPaymentsEnabled().
  if (input.provider !== 'manual' && !(await getSettings()).paymentProviders.includes(input.provider)) {
    throw new Error(`Payment provider ${input.provider} is disabled by the administrator`)
  }
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error('Invalid payment amount')
  const [payment] = await getDb()
    .insert(schema.payments)
    .values({ userId: input.userId, purpose: input.purpose, referenceId: input.referenceId, amount: input.amount, provider: input.provider })
    .returning()
  if (!payment) throw new Error('payment insert returned nothing')
  return { payment, checkoutUrl: checkoutUrl(payment, input.returnPath) }
}

function checkoutUrl(p: Payment, returnPath: string): string {
  const e = env()
  const returnUrl = `${e.APP_URL}${returnPath}`
  switch (p.provider) {
    case 'payme': {
      // Payme amounts are in tiyin (1 so'm = 100 tiyin).
      const params = `m=${e.PAYME_MERCHANT_ID};ac.payment_id=${p.id};a=${p.amount * 100};c=${returnUrl}`
      return `https://checkout.paycom.uz/${Buffer.from(params).toString('base64')}`
    }
    case 'click': {
      const q = new URLSearchParams({
        service_id: e.CLICK_SERVICE_ID ?? '',
        merchant_id: e.CLICK_MERCHANT_ID ?? '',
        amount: String(p.amount),
        transaction_param: p.id,
        return_url: returnUrl,
      })
      return `https://my.click.uz/services/pay?${q}`
    }
    case 'manual':
      return `/tolov/test/${p.id}?return=${encodeURIComponent(returnPath)}`
    case 'uzum':
      throw new Error('Uzum Pay is not integrated yet')
  }
}

/**
 * Marks a payment paid and runs its business effect in the same transaction.
 * Idempotent: a payment already paid is returned unchanged.
 */
export async function markPaymentPaid(paymentId: string, providerTxId: string | null, tx?: Tx): Promise<Payment> {
  const run = async (t: Tx) => {
    const [p] = await t.select().from(schema.payments).where(eq(schema.payments.id, paymentId)).for('update').limit(1)
    if (!p) throw new Error('Payment not found')
    if (p.status === 'paid') return p
    if (p.status !== 'pending') throw new Error(`Payment is ${p.status}`)
    const [updated] = await t
      .update(schema.payments)
      .set({ status: 'paid', paidAt: new Date(), providerTxId: providerTxId ?? p.providerTxId })
      .where(and(eq(schema.payments.id, paymentId), eq(schema.payments.status, 'pending')))
      .returning()
    if (!updated) throw new Error('Payment state changed concurrently')
    await fulfillPayment(t, updated)
    return updated
  }
  return tx ? run(tx) : getDb().transaction(run)
}

/** failed: only from pending; refunded: only from paid. Other states are left untouched. */
export async function markPaymentFailed(paymentId: string, status: 'failed' | 'refunded', tx?: Tx): Promise<void> {
  const from = status === 'failed' ? 'pending' : 'paid'
  await (tx ?? getDb())
    .update(schema.payments)
    .set({ status })
    .where(and(eq(schema.payments.id, paymentId), eq(schema.payments.status, from)))
}
