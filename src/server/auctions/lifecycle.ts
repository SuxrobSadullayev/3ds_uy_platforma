import 'server-only'
import { and, eq, lte, ne, or } from 'drizzle-orm'
import { getDb, schema, type Tx } from '@/lib/db'
import { audit } from '@/lib/audit'
import { formatDateTime, formatMoney } from '@/lib/format'
import { notify, type NotificationInput } from '@/lib/services/notify'
import { effectiveStatus, paymentDueAt, pickWinner, type AuctionStatus } from '@/lib/auction/rules'
import { emitAuctionEvent } from './events'

const { auctions, auctionParticipants, bids } = schema

export type PendingNotification = { userIds: string[]; input: NotificationInput }

/** Sends notifications collected inside a transaction, after it committed (SMS/email never hold row locks). */
export async function flushNotifications(list: PendingNotification[]): Promise<void> {
  for (const n of list) {
    await notify(n.userIds, n.input).catch((err: unknown) => console.error('[auctions] notify failed', err))
  }
}

/**
 * Moves an auction along its time-driven states (scheduled → live → ended) if its times have passed.
 * Idempotent and safe under concurrency (row lock); used by the cron job and lazily by reads/bids.
 * Returns the resulting status, or null when the auction does not exist.
 */
export async function advanceAuction(auctionId: string): Promise<AuctionStatus | null> {
  const pending: PendingNotification[] = []
  const status = await getDb().transaction(async (tx) => {
    const [a] = await tx.select().from(auctions).where(eq(auctions.id, auctionId)).for('update').limit(1)
    if (!a) return null
    const target = effectiveStatus(a, new Date())
    if (target === a.status) return a.status
    const link = `/auktsion/${a.id}`
    const paidIds = (
      await tx
        .select({ userId: auctionParticipants.userId })
        .from(auctionParticipants)
        .where(and(eq(auctionParticipants.auctionId, a.id), eq(auctionParticipants.depositStatus, 'paid')))
    ).map((p) => p.userId)

    if (target === 'live') {
      await tx.update(auctions).set({ status: 'live' }).where(eq(auctions.id, a.id))
      await audit({ actorId: null, action: 'auction.start', entityType: 'auction', entityId: a.id }, tx)
      pending.push({
        userIds: paidIds,
        input: { kind: 'auction', title: 'Auktsion boshlandi', body: `"${a.title}" (lot ${a.lotNumber}) auktsioni boshlandi. Taklif bering!`, link, channels: ['sms'] },
      })
    } else {
      await endAuction(tx, a, paidIds, pending)
    }
    await emitAuctionEvent(tx, a.id, { t: 'state', status: target })
    return target
  })
  await flushNotifications(pending)
  return status
}

async function endAuction(tx: Tx, a: typeof auctions.$inferSelect, paidIds: string[], pending: PendingNotification[]): Promise<void> {
  const rows = await tx
    .select({ id: bids.id, userId: bids.userId, amount: bids.amount, createdAt: bids.createdAt })
    .from(bids)
    .where(eq(bids.auctionId, a.id))
  const winner = pickWinner(rows)
  const due = winner ? paymentDueAt(a.endsAt) : null
  await tx
    .update(auctions)
    .set({
      status: 'ended',
      winnerId: winner?.userId ?? null,
      winningBidId: winner?.id ?? null,
      paymentDueAt: due,
      currentPrice: winner?.amount ?? a.currentPrice,
    })
    .where(eq(auctions.id, a.id))
  // Losers' deposits are released; the money transfer itself is done by finance (manual refund).
  await tx
    .update(auctionParticipants)
    .set({ depositStatus: 'refunded' })
    .where(
      and(
        eq(auctionParticipants.auctionId, a.id),
        eq(auctionParticipants.depositStatus, 'paid'),
        winner ? ne(auctionParticipants.userId, winner.userId) : undefined,
      ),
    )
  await audit(
    { actorId: null, action: 'auction.end', entityType: 'auction', entityId: a.id, metadata: { winnerId: winner?.userId ?? null, amount: winner?.amount ?? null, bids: rows.length } },
    tx,
  )
  const link = `/auktsion/${a.id}`
  if (winner && due) {
    pending.push({
      userIds: [winner.userId],
      input: {
        kind: 'auction',
        title: "Tabriklaymiz! Siz auktsion g'olibisiz",
        body: `"${a.title}" (lot ${a.lotNumber}) bo'yicha g'olib taklif: ${formatMoney(winner.amount)}. To'lov muddati: ${formatDateTime(due)} gacha. Hujjatlar paketi va shartnoma operator tomonidan yuboriladi.`,
        link,
        channels: ['sms', 'email'],
      },
    })
  }
  const others = paidIds.filter((id) => id !== winner?.userId)
  if (others.length > 0) {
    pending.push({
      userIds: others,
      input: {
        kind: 'auction',
        title: 'Auktsion yakunlandi',
        body: `"${a.title}" (lot ${a.lotNumber}) auktsioni yakunlandi. Garov pulingiz qaytariladi.`,
        link,
        channels: ['email'],
      },
    })
  }
}

/** Ensures time-driven transitions happened before an auction is shown or acted on. */
export async function syncAuctions<A extends { id: string; status: AuctionStatus; startsAt: Date; endsAt: Date }>(list: A[]): Promise<boolean> {
  const stale = list.filter((a) => effectiveStatus(a, new Date()) !== a.status)
  for (const a of stale) await advanceAuction(a.id)
  return stale.length > 0
}

/** Auctions whose time-driven transition is due (for the cron job). */
export async function dueAuctionIds(limit = 100): Promise<string[]> {
  const now = new Date()
  const rows = await getDb()
    .select({ id: auctions.id })
    .from(auctions)
    .where(
      or(
        and(eq(auctions.status, 'scheduled'), lte(auctions.startsAt, now)),
        and(eq(auctions.status, 'live'), lte(auctions.endsAt, now)),
      ),
    )
    .limit(limit)
  return rows.map((r) => r.id)
}
