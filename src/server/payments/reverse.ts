import 'server-only'
import { eq } from 'drizzle-orm'
import { schema, type Tx } from '@/lib/db'
import type { Payment } from '@/lib/services/payments'
import { cancelDealTx, flagRefundForAdmin } from '@/server/deals/service'

/**
 * A gateway reported a refund of a payment we already fulfilled. Reverses the business effect where
 * that is safe; otherwise flags it for an admin. Returns false when the refund must be refused.
 */
export async function reverseRefundedPayment(tx: Tx, p: Payment, source: string): Promise<boolean> {
  if (p.purpose === 'deal_escrow') {
    const [deal] = await tx.select().from(schema.deals).where(eq(schema.deals.id, p.referenceId)).for('update').limit(1)
    if (!deal) return true
    // Escrow of a signed / completed deal is no longer refundable through the gateway.
    if (deal.status === 'signed' || deal.status === 'completed') return false
    if (deal.status === 'escrow_funded' || deal.status === 'initiated') {
      await tx.update(schema.payments).set({ status: 'refunded' }).where(eq(schema.payments.id, p.id))
      await cancelDealTx(tx, deal, null, `${source} to'lovni qaytardi`)
      return true
    }
    return true
  }
  // Effects of other purposes (deposits, installments, shares, subscriptions) belong to other modules: an admin decides.
  await flagRefundForAdmin(tx, p, `${source} to'lovni qaytardi — oqibatlarini tekshiring`, null)
  return true
}
