import 'server-only'
import { and, eq, sql } from 'drizzle-orm'
import { schema, type Tx } from '@/lib/db'
import type { Payment } from '@/lib/services/payments'
import { PLANS } from '@/lib/company/plans'
import { notify } from '@/lib/services/notify'
import { flagRefundForAdmin, onDealEscrowFunded, propertyBlocker } from '@/server/deals/service'


/** Business effect of a confirmed payment. Runs inside the payment's transaction. */
export async function fulfillPayment(tx: Tx, p: Payment): Promise<void> {
  switch (p.purpose) {
    case 'auction_deposit': {
      // A checkout completed after the auction closed must not grant bidding rights; it is refunded by admin instead.
      const [auction] = await tx
        .select({ status: schema.auctions.status })
        .from(schema.auctions)
        .where(eq(schema.auctions.id, p.referenceId))
        .limit(1)
      const open = auction?.status === 'scheduled' || auction?.status === 'live'
      const [updated] = await tx
        .update(schema.auctionParticipants)
        .set({ depositStatus: open ? 'paid' : 'refunded' })
        .where(
          and(
            eq(schema.auctionParticipants.auctionId, p.referenceId),
            eq(schema.auctionParticipants.userId, p.userId),
            eq(schema.auctionParticipants.depositStatus, 'pending'),
          ),
        )
        .returning({ userId: schema.auctionParticipants.userId })
      if (!updated) {
        // Deposit already settled (second checkout paid): keep the money traceable for a manual refund.
        await flagRefundForAdmin(tx, p, "auktsion garovi allaqachon to'langan", null)
        return
      }
      if (!open) await flagRefundForAdmin(tx, p, "to'lov auktsion yopilgandan keyin keldi", null)
      await notify(
        [p.userId],
        open
          ? { kind: 'auction', title: 'Garov puli qabul qilindi', body: 'Endi auktsionda taklif bera olasiz.', link: `/auktsion/${p.referenceId}` }
          : { kind: 'auction', title: 'Auktsion yakunlangan', body: "To'lov auktsion yopilgandan keyin keldi. Garov puli qaytariladi.", link: `/auktsion/${p.referenceId}` },
        tx,
      )
      return
    }
    case 'r2o_installment': {
      const [live] = await tx
        .select({ status: schema.r2oAgreements.status })
        .from(schema.r2oInstallments)
        .innerJoin(schema.r2oAgreements, eq(schema.r2oInstallments.agreementId, schema.r2oAgreements.id))
        .where(eq(schema.r2oInstallments.id, p.referenceId))
        .for('update', { of: schema.r2oAgreements })
        .limit(1)
      if (live?.status !== 'active' && live?.status !== 'extended') {
        // Agreement was cancelled while the tenant was at checkout: the money goes back.
        await flagRefundForAdmin(tx, p, 'R2O shartnomasi faol emas', null)
        return
      }
      // Only an unpaid installment can be settled; a second payment for the same installment goes to admin refund.
      const [paid] = await tx
        .update(schema.r2oInstallments)
        .set({ status: 'paid', paidAt: new Date() })
        .where(and(eq(schema.r2oInstallments.id, p.referenceId), sql`${schema.r2oInstallments.status} <> 'paid'`))
        .returning({ agreementId: schema.r2oInstallments.agreementId, seq: schema.r2oInstallments.seq })
      if (!paid) {
        await flagRefundForAdmin(tx, p, "R2O to'lovi allaqachon to'langan bo'lib chiqdi", null)
        return
      }

      const [agreement] = await tx
        .select({ sellerId: schema.r2oAgreements.sellerId })
        .from(schema.r2oAgreements)
        .where(eq(schema.r2oAgreements.id, paid.agreementId))
        .limit(1)
      if (agreement) {
        await notify(
          [agreement.sellerId],
          { kind: 'r2o', title: "R2O to'lovi qabul qilindi", body: `${paid.seq}-oylik to'lov ijarachi tomonidan to'landi.`, link: `/rent-to-own/${paid.agreementId}` },
          tx,
        )
      }
      return
    }
    case 'deal_escrow': {
      // Two buyers can reach checkout at the same time; only one escrow may reserve the property.
      const [target] = await tx.select({ propertyId: schema.deals.propertyId }).from(schema.deals).where(eq(schema.deals.id, p.referenceId)).limit(1)
      const blocked = target ? await propertyBlocker(tx, target.propertyId, p.referenceId) : 'Bitim topilmadi'
      if (blocked) {
        await flagRefundForAdmin(tx, p, `escrow qabul qilinmadi: ${blocked}`, null)
        return
      }
      const [deal] = await tx
        .update(schema.deals)
        .set({ status: 'escrow_funded' })
        .where(and(eq(schema.deals.id, p.referenceId), eq(schema.deals.status, 'initiated')))
        .returning()
      if (deal) {
        await notify([deal.sellerId], { kind: 'deal', title: "Escrow to'ldirildi", body: "Xaridor mablag'ni escrow hisobiga o'tkazdi. Shartnomani imzolang.", link: `/bitimlar/${deal.id}` }, tx)
        await onDealEscrowFunded(tx, deal, p)
      } else {
        // Deal no longer awaits escrow (double payment or cancelled meanwhile): keep the money traceable and refund manually.
        await flagRefundForAdmin(tx, p, "bitim escrow kutmayotgan paytda to'lov keldi", null)
      }
      return
    }
    case 'subscription': {
      const [org] = await tx.select({ plan: schema.organizations.plan }).from(schema.organizations).where(eq(schema.organizations.id, p.referenceId)).for('update').limit(1)
      // A concurrent plan switch can leave a cheaper checkout open; never extend a plan for less than its price.
      if (!org || p.amount < PLANS[org.plan].monthlyPrice) {
        await flagRefundForAdmin(tx, p, "obuna summasi joriy tarif narxiga mos emas", null)
        return
      }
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
