import 'server-only'
import { and, eq, sql } from 'drizzle-orm'
import { schema, type Tx } from '@/lib/db'
import type { Payment } from '@/lib/services/payments'
import { notify } from '@/lib/services/notify'


/** Business effect of a confirmed payment. Runs inside the payment's transaction. */
export async function fulfillPayment(tx: Tx, p: Payment): Promise<void> {
  switch (p.purpose) {
    case 'auction_deposit': {
      await tx
        .update(schema.auctionParticipants)
        .set({ depositStatus: 'paid' })
        .where(and(eq(schema.auctionParticipants.auctionId, p.referenceId), eq(schema.auctionParticipants.userId, p.userId)))
      await notify([p.userId], { kind: 'auction', title: "Garov puli qabul qilindi", body: "Endi auktsionda taklif bera olasiz.", link: `/auktsion/${p.referenceId}` }, tx)
      return
    }
    case 'r2o_installment': {
      await tx
        .update(schema.r2oInstallments)
        .set({ status: 'paid', paidAt: new Date() })
        .where(eq(schema.r2oInstallments.id, p.referenceId))
      return
    }
    case 'deal_escrow': {
      await tx
        .update(schema.deals)
        .set({ status: 'escrow_funded' })
        .where(and(eq(schema.deals.id, p.referenceId), eq(schema.deals.status, 'initiated')))
      const [deal] = await tx.select().from(schema.deals).where(eq(schema.deals.id, p.referenceId)).limit(1)
      if (deal) {
        await notify([deal.sellerId], { kind: 'deal', title: "Escrow to'ldirildi", body: "Xaridor mablag'ni escrow hisobiga o'tkazdi. Shartnomani imzolang.", link: `/bitimlar/${deal.id}` }, tx)
      }
      return
    }
    case 'subscription': {
      await tx
        .update(schema.organizations)
        .set({ planUntil: sql`greatest(coalesce(${schema.organizations.planUntil}, now()), now()) + interval '30 days'` })
        .where(eq(schema.organizations.id, p.referenceId))
      return
    }
    case 'premium_listing': {
      await tx
        .update(schema.properties)
        .set({ featuredUntil: sql`greatest(coalesce(${schema.properties.featuredUntil}, now()), now()) + interval '30 days'` })
        .where(eq(schema.properties.id, p.referenceId))
      return
    }
    case 'fractional_shares': {
      // referenceId = offering id; shares = amount / pricePerShare (validated when the payment was created)
      const [offering] = await tx
        .select()
        .from(schema.fractionalOfferings)
        .where(eq(schema.fractionalOfferings.id, p.referenceId))
        .for('update')
        .limit(1)
      if (!offering) throw new Error('Offering not found')
      const shares = Math.floor(p.amount / offering.pricePerShare)
      if (shares <= 0 || offering.sharesSold + shares > offering.totalShares) throw new Error('Not enough shares left')
      await tx
        .insert(schema.fractionalShares)
        .values({ offeringId: offering.id, investorId: p.userId, shares })
        .onConflictDoUpdate({
          target: [schema.fractionalShares.offeringId, schema.fractionalShares.investorId],
          set: { shares: sql`${schema.fractionalShares.shares} + ${shares}` },
        })
      const sold = offering.sharesSold + shares
      await tx
        .update(schema.fractionalOfferings)
        .set({ sharesSold: sold, status: sold >= offering.totalShares ? 'funded' : 'open' })
        .where(eq(schema.fractionalOfferings.id, offering.id))
      return
    }
  }
}
