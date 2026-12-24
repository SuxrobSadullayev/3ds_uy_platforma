import 'server-only'
import { and, eq, sql } from 'drizzle-orm'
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
  if (p.purpose === 'auction_deposit') {
    const [auction] = await tx.select({ status: schema.auctions.status, winnerId: schema.auctions.winnerId }).from(schema.auctions).where(eq(schema.auctions.id, p.referenceId)).for('update').limit(1)
    // The winner's deposit secures the purchase and is settled with it, not refunded on its own.
    if (auction && auction.winnerId === p.userId && auction.status !== 'cancelled') return false
    await tx
      .update(schema.auctionParticipants)
      .set({ depositStatus: 'refunded' })
      .where(and(eq(schema.auctionParticipants.auctionId, p.referenceId), eq(schema.auctionParticipants.userId, p.userId)))
    return true
  }
  if (p.purpose === 'fractional_shares') {
    const [offering] = await tx.select().from(schema.fractionalOfferings).where(eq(schema.fractionalOfferings.id, p.referenceId)).for('update').limit(1)
    if (!offering) return true
    const shares = Math.floor(p.amount / offering.pricePerShare)
    const [held] = await tx
      .update(schema.fractionalShares)
      .set({ shares: sql`${schema.fractionalShares.shares} - ${shares}` })
      .where(and(eq(schema.fractionalShares.offeringId, offering.id), eq(schema.fractionalShares.investorId, p.userId), sql`${schema.fractionalShares.shares} >= ${shares}`))
      .returning({ shares: schema.fractionalShares.shares })
    if (!held) return false
    await tx
      .update(schema.fractionalOfferings)
      .set({ sharesSold: sql`greatest(${schema.fractionalOfferings.sharesSold} - ${shares}, 0)`, status: offering.status === 'funded' ? 'open' : offering.status })
      .where(eq(schema.fractionalOfferings.id, offering.id))
    return true
  }
  // Installments and subscriptions have no safe automatic reversal (service already rendered): an admin decides.
  await flagRefundForAdmin(tx, p, `${source} to'lovni qaytardi — oqibatlarini tekshiring`, null)
  return true
}
