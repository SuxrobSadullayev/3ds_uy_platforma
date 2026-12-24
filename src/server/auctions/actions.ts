'use server'

import { enabledProviders } from '@/server/payments/providers'
import { and, asc, desc, eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import type { SessionUser } from '@/lib/auth/session'
import { getDb, schema } from '@/lib/db'
import { formatMoney } from '@/lib/format'
import { rateLimit } from '@/lib/rate-limit'
import { createPayment } from '@/lib/services/payments'
import { moneyInput, uuid } from '@/lib/validation/common'
import { checkBid, minNextBid, type BidRejection } from '@/lib/auction/rules'
import { emitAuctionEvent } from './events'
import { flushNotifications, type PendingNotification } from './lifecycle'
import { getAuction } from './queries'

const { auctions, auctionParticipants, bids } = schema

/** Bidders are verified private buyers and investors; staff and organizations never bid. */
async function requireBidder(): Promise<SessionUser> {
  const user = await requireUser('buyer', 'investor')
  if (user.role !== 'buyer' && user.role !== 'investor') throw new UserError('Auktsionda faqat xaridor va investorlar ishtirok eta oladi')
  if (user.kycStatus !== 'verified') throw new UserError("Ishtirok etish uchun avval profilingizda shaxsingizni tasdiqlang (KYC)")
  return user
}

const REJECTION: Record<BidRejection, (min: number) => string> = {
  not_live: () => 'Auktsion hozir faol emas',
  invalid_amount: () => "Taklif summasi noto'g'ri",
  too_low: (min) => `Taklif kamida ${formatMoney(min)} bo'lishi kerak`,
  already_leading: () => 'Sizning taklifingiz hozir eng yuqori',
  sealed_already_bid: () => 'Yopiq auktsionda faqat bitta taklif berish mumkin',
}

export type PlaceBidResult = { bidId: string; currentPrice: number | null; bidCount: number; endsAt: string; minNextBid: number }

export const placeBid = action(z.object({ auctionId: uuid, amount: moneyInput }), async ({ auctionId, amount }): Promise<PlaceBidResult> => {
  const user = await requireBidder()
  if (!(await rateLimit(`auction-bid:${user.id}`, 10, 10))) throw new UserError("Juda ko'p taklif yuborildi. Bir necha soniyadan so'ng qayta urinib ko'ring")
  // Applies a due scheduled→live / live→ended transition before the bid is judged.
  if (!(await getAuction(auctionId))) throw new UserError('Auktsion topilmadi')

  const pending: PendingNotification[] = []
  const result = await getDb().transaction(async (tx) => {
    const [a] = await tx.select().from(auctions).where(eq(auctions.id, auctionId)).for('update').limit(1)
    if (!a) throw new UserError('Auktsion topilmadi')
    if (a.createdById === user.id) throw new UserError("Auktsion tashkilotchisi taklif bera olmaydi")
    const [p] = await tx
      .select({ alias: auctionParticipants.alias, depositStatus: auctionParticipants.depositStatus })
      .from(auctionParticipants)
      .where(and(eq(auctionParticipants.auctionId, a.id), eq(auctionParticipants.userId, user.id)))
      .limit(1)
    if (!p || p.depositStatus !== 'paid') throw new UserError("Taklif berish uchun ro'yxatdan o'ting va garov pulini to'lang")

    const sealed = a.type === 'sealed'
    const [leader] = await tx
      .select({ userId: bids.userId })
      .from(bids)
      .where(eq(bids.auctionId, a.id))
      .orderBy(desc(bids.amount), asc(bids.createdAt))
      .limit(1)
    const [own] = sealed
      ? await tx.select({ id: bids.id }).from(bids).where(and(eq(bids.auctionId, a.id), eq(bids.userId, user.id))).limit(1)
      : []
    const now = new Date()
    const check = checkBid({ auction: a, amount, now, userId: user.id, leaderUserId: leader?.userId ?? null, userHasBid: !!own })
    if (!check.ok) throw new UserError(REJECTION[check.reason](check.minBid))

    const [bid] = await tx.insert(bids).values({ auctionId: a.id, userId: user.id, amount, createdAt: now }).returning({ id: bids.id })
    if (!bid) throw new Error('bid insert returned nothing')
    const bidCount = a.bidCount + 1
    const currentPrice = check.updatesPrice ? amount : a.currentPrice
    await tx.update(auctions).set({ currentPrice, bidCount, endsAt: check.endsAt }).where(eq(auctions.id, a.id))
    const extended = check.endsAt.getTime() !== a.endsAt.getTime()
    await audit({ actorId: user.id, action: 'auction.bid', entityType: 'auction', entityId: a.id, metadata: { bidId: bid.id, amount, extended } }, tx)

    const next = minNextBid({ ...a, currentPrice, bidCount })
    const publicPrice = sealed ? null : currentPrice
    await emitAuctionEvent(tx, a.id, {
      t: 'bid',
      bid: { id: bid.id, alias: p.alias, amount: sealed ? null : amount, createdAt: now.toISOString() },
      currentPrice: publicPrice,
      bidCount,
      endsAt: check.endsAt.toISOString(),
      minNextBid: next,
    })
    if (!sealed && leader && leader.userId !== user.id) {
      pending.push({
        userIds: [leader.userId],
        input: { kind: 'auction', title: 'Taklifingizdan oshib ketildi', body: `"${a.title}" (lot ${a.lotNumber}): yangi taklif ${formatMoney(amount)}.`, link: `/auktsion/${a.id}` },
      })
    }
    return { bidId: bid.id, currentPrice: publicPrice, bidCount, endsAt: check.endsAt.toISOString(), minNextBid: next }
  })
  await flushNotifications(pending)
  return result
})

const PROVIDERS = schema.paymentProvider.enumValues

/** Picks a public pseudonym "Ishtirokchi #NNNN" not yet used in this auction. */
function pickAlias(taken: Set<string>): string {
  for (let i = 0; i < 50; i++) {
    const alias = `Ishtirokchi #${1000 + Math.floor(Math.random() * 9000)}`
    if (!taken.has(alias)) return alias
  }
  return `Ishtirokchi #${100000 + Math.floor(Math.random() * 900000)}`
}

/**
 * Registers the user for an auction and sends them to pay. One payment covers the refundable deposit
 * plus the non-refundable participation fee (purpose auction_deposit, fulfilled by marking the deposit paid).
 */
export const registerForAuction = formAction(
  z.object({ auctionId: uuid, provider: z.enum(PROVIDERS) }),
  async ({ auctionId, provider }): Promise<never> => {
    const user = await requireBidder()
    if (!(await rateLimit(`auction-register:${user.id}`, 5, 60))) throw new UserError("Juda ko'p urinish. Bir daqiqadan so'ng qayta urinib ko'ring")
    if (!(await enabledProviders()).includes(provider)) throw new UserError("Tanlangan to'lov usuli mavjud emas")
    const a = await getAuction(auctionId)
    if (!a || (a.status !== 'scheduled' && a.status !== 'live')) throw new UserError("Bu auktsionga ro'yxatdan o'tib bo'lmaydi")
    if (a.createdById === user.id) throw new UserError("Auktsion tashkilotchisi ishtirok eta olmaydi")

    await getDb().transaction(async (tx) => {
      // Lock the auction so concurrent registrations pick distinct aliases.
      await tx.select({ id: auctions.id }).from(auctions).where(eq(auctions.id, a.id)).for('update')
      const rows = await tx
        .select({ userId: auctionParticipants.userId, alias: auctionParticipants.alias, depositStatus: auctionParticipants.depositStatus })
        .from(auctionParticipants)
        .where(eq(auctionParticipants.auctionId, a.id))
      const mine = rows.find((r) => r.userId === user.id)
      if (mine && mine.depositStatus !== 'pending') throw new UserError("Siz bu auktsionga allaqachon ro'yxatdan o'tgansiz")
      if (!mine) {
        const alias = pickAlias(new Set(rows.map((r) => r.alias)))
        await tx.insert(auctionParticipants).values({ auctionId: a.id, userId: user.id, alias })
        await audit({ actorId: user.id, action: 'auction.register', entityType: 'auction', entityId: a.id, metadata: { alias } }, tx)
        await emitAuctionEvent(tx, a.id, { t: 'participants' })
      }
      // Void earlier unfinished checkouts so only one deposit payment can complete (gateways reject voided ones).
      await tx
        .update(schema.payments)
        .set({ status: 'failed' })
        .where(
          and(
            eq(schema.payments.purpose, 'auction_deposit'),
            eq(schema.payments.referenceId, a.id),
            eq(schema.payments.userId, user.id),
            eq(schema.payments.status, 'pending'),
          ),
        )
    })

    const { checkoutUrl } = await createPayment({
      userId: user.id,
      purpose: 'auction_deposit',
      referenceId: a.id,
      amount: a.depositAmount + a.participationFee,
      provider,
      returnPath: `/auktsion/${a.id}`,
    })
    redirect(checkoutUrl)
  },
)
