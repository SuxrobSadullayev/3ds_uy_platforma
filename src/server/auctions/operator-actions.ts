'use server'

import { cancelCompetingDeals } from '@/server/deals/service'
import { and, eq, inArray, ne } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import type { SessionUser } from '@/lib/auth/session'
import { getDb, schema, type Tx } from '@/lib/db'
import { intInput, moneyInput, uuid } from '@/lib/validation/common'
import { tashkentLocalToUtc, validateAuctionDraft } from '@/lib/auction/rules'
import { generateDocument, loadDocParty, toDocProperty } from '@/server/documents/service'
import { emitAuctionEvent } from './events'
import { flushNotifications, type PendingNotification } from './lifecycle'
import { canManage, getAuction } from './queries'

const { auctions, auctionParticipants, properties } = schema

const localDateTime = z.string().transform((v, ctx) => {
  const d = tashkentLocalToUtc(v)
  if (!d) {
    ctx.addIssue({ code: 'custom', message: "Sana va vaqtni to'g'ri kiriting" })
    return z.NEVER
  }
  return d
})

const fields = z.object({
  title: z.string().min(3, 'Kamida 3 ta belgi').max(200),
  description: z.string().min(10, 'Kamida 10 ta belgi').max(5000),
  lotNumber: z
    .string()
    .max(40)
    .regex(/^[A-Za-z0-9][A-Za-z0-9\-/]*$/, "Lot raqami harf, raqam, '-' va '/' dan iborat bo'lsin"),
  type: z.enum(schema.auctionType.enumValues),
  propertyId: uuid.optional(),
  startingPrice: moneyInput,
  minIncrement: moneyInput,
  depositAmount: moneyInput,
  participationFee: moneyInput.default(0),
  startsAt: localDateTime,
  endsAt: localDateTime,
  antiSnipingSeconds: intInput(0, 1800).default(120),
})

type Fields = z.infer<typeof fields>

function withRules<S extends z.ZodType<Fields>>(s: S) {
  return s.superRefine((v, ctx) => {
    for (const [path, message] of Object.entries(validateAuctionDraft(v, new Date()))) ctx.addIssue({ code: 'custom', path: [path], message })
  })
}

async function requireOperator(): Promise<SessionUser> {
  return requireUser('state_operator')
}

/** Locks an auction the user may manage (own for operators, any for super admin). */
async function lockManaged(tx: Tx, id: string, user: SessionUser) {
  const [a] = await tx.select().from(auctions).where(eq(auctions.id, id)).for('update').limit(1)
  if (!a || !canManage(a, user)) throw new UserError('Auktsion topilmadi')
  return a
}

/** A linked lot must be a state property that is not sold and not in another active auction. */
async function assertPropertyAvailable(tx: Tx, propertyId: string, exceptAuctionId?: string): Promise<void> {
  const [p] = await tx.select({ type: properties.type, status: properties.status }).from(properties).where(eq(properties.id, propertyId)).limit(1)
  if (!p || p.type !== 'state') throw new UserError("Faqat davlat mulki turidagi obyektni tanlash mumkin")
  if (p.status === 'sold') throw new UserError('Bu mulk allaqachon sotilgan')
  const [busy] = await tx
    .select({ id: auctions.id })
    .from(auctions)
    .where(
      and(
        eq(auctions.propertyId, propertyId),
        inArray(auctions.status, ['draft', 'scheduled', 'live', 'ended']),
        exceptAuctionId ? ne(auctions.id, exceptAuctionId) : undefined,
      ),
    )
    .limit(1)
  if (busy) throw new UserError('Bu mulk boshqa faol auktsionga biriktirilgan')
}

async function assertLotFree(tx: Tx, lotNumber: string, exceptAuctionId?: string): Promise<void> {
  const [dup] = await tx
    .select({ id: auctions.id })
    .from(auctions)
    .where(and(eq(auctions.lotNumber, lotNumber), exceptAuctionId ? ne(auctions.id, exceptAuctionId) : undefined))
    .limit(1)
  if (dup) throw new UserError(`"${lotNumber}" lot raqami band`)
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code: unknown }).code === '23505'
}

function values(v: Fields) {
  return {
    title: v.title,
    description: v.description,
    lotNumber: v.lotNumber,
    type: v.type,
    propertyId: v.propertyId ?? null,
    startingPrice: v.startingPrice,
    currentPrice: v.startingPrice,
    minIncrement: v.minIncrement,
    depositAmount: v.depositAmount,
    participationFee: v.participationFee,
    startsAt: v.startsAt,
    endsAt: v.endsAt,
    antiSnipingSeconds: v.type === 'open' ? v.antiSnipingSeconds : 0,
  }
}

export const createAuction = formAction(withRules(fields), async (v): Promise<never> => {
  const user = await requireOperator()
  let id: string
  try {
    id = await getDb().transaction(async (tx) => {
      if (v.propertyId) await assertPropertyAvailable(tx, v.propertyId)
      await assertLotFree(tx, v.lotNumber)
      const [row] = await tx.insert(auctions).values({ ...values(v), createdById: user.id, status: 'draft' }).returning({ id: auctions.id })
      if (!row) throw new Error('auction insert returned nothing')
      await audit({ actorId: user.id, action: 'auction.create', entityType: 'auction', entityId: row.id, metadata: { lotNumber: v.lotNumber } }, tx)
      return row.id
    })
  } catch (err) {
    if (isUniqueViolation(err)) throw new UserError(`"${v.lotNumber}" lot raqami band`)
    throw err
  }
  revalidatePath('/davlat-operator')
  redirect(`/davlat-operator/auktsionlar/${id}`)
})

export const updateAuction = formAction(withRules(fields.extend({ id: uuid })), async (v): Promise<never> => {
  const user = await requireOperator()
  try {
    await getDb().transaction(async (tx) => {
      const a = await lockManaged(tx, v.id, user)
      if (a.status !== 'draft') throw new UserError("Faqat qoralama holatidagi auktsionni tahrirlash mumkin")
      if (v.propertyId) await assertPropertyAvailable(tx, v.propertyId, a.id)
      await assertLotFree(tx, v.lotNumber, a.id)
      await tx.update(auctions).set(values(v)).where(eq(auctions.id, a.id))
      await audit({ actorId: user.id, action: 'auction.update', entityType: 'auction', entityId: a.id }, tx)
    })
  } catch (err) {
    if (isUniqueViolation(err)) throw new UserError(`"${v.lotNumber}" lot raqami band`)
    throw err
  }
  revalidatePath('/davlat-operator', 'layout')
  redirect(`/davlat-operator/auktsionlar/${v.id}`)
})

/** draft → scheduled: the auction becomes public and open for registration. */
export const scheduleAuction = formAction(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireOperator()
  await getDb().transaction(async (tx) => {
    const a = await lockManaged(tx, id, user)
    if (a.status !== 'draft') throw new UserError("Faqat qoralamani e'lon qilish mumkin")
    const errors = Object.values(validateAuctionDraft(a, new Date()))
    if (errors.length > 0) throw new UserError(`${errors[0]}. Auktsionni tahrirlang.`)
    if (a.propertyId) await assertPropertyAvailable(tx, a.propertyId, a.id)
    await tx.update(auctions).set({ status: 'scheduled' }).where(eq(auctions.id, a.id))
    await audit({ actorId: user.id, action: 'auction.schedule', entityType: 'auction', entityId: a.id }, tx)
  })
  revalidatePath('/davlat-operator', 'layout')
  revalidatePath('/auktsion')
})

/** Stops an auction (any state before finalization); paid deposits are released for refund. */
export const cancelAuction = formAction(
  z.object({ id: uuid, reason: z.string().min(5, 'Sababni yozing (kamida 5 ta belgi)').max(500) }),
  async ({ id, reason }) => {
    const user = await requireOperator()
    const pending: PendingNotification[] = []
    await getDb().transaction(async (tx) => {
      const a = await lockManaged(tx, id, user)
      if (a.status === 'finalized' || a.status === 'cancelled') throw new UserError("Bu auktsionni bekor qilib bo'lmaydi")
      const participants = await tx
        .select({ userId: auctionParticipants.userId })
        .from(auctionParticipants)
        .where(eq(auctionParticipants.auctionId, a.id))
      await tx.update(auctions).set({ status: 'cancelled' }).where(eq(auctions.id, a.id))
      await tx
        .update(auctionParticipants)
        .set({ depositStatus: 'refunded' })
        .where(and(eq(auctionParticipants.auctionId, a.id), eq(auctionParticipants.depositStatus, 'paid')))
      await audit({ actorId: user.id, action: 'auction.cancel', entityType: 'auction', entityId: a.id, metadata: { reason, previousStatus: a.status } }, tx)
      await emitAuctionEvent(tx, a.id, { t: 'state', status: 'cancelled' })
      if (participants.length > 0) {
        pending.push({
          userIds: participants.map((p) => p.userId),
          input: {
            kind: 'auction',
            title: 'Auktsion bekor qilindi',
            body: `"${a.title}" (lot ${a.lotNumber}) bekor qilindi. Sabab: ${reason}. To'langan garov pullari qaytariladi.`,
            link: `/auktsion/${a.id}`,
            channels: ['sms', 'email'],
          },
        })
      }
    })
    await flushNotifications(pending)
    revalidatePath('/davlat-operator', 'layout')
    revalidatePath('/auktsion')
  },
)

export type FinalizeResult = { protocolId: string | null }

/** ended → finalized: confirms the winner, issues the auction protocol and marks the lot sold. */
export const finalizeAuction = formAction(z.object({ id: uuid }), async ({ id }): Promise<FinalizeResult> => {
  const user = await requireOperator()
  // Make sure an auction whose end time passed is ended (winner determined) first.
  if (!(await getAuction(id))) throw new UserError('Auktsion topilmadi')
  const pending: PendingNotification[] = []
  const result = await getDb().transaction(async (tx) => {
    const a = await lockManaged(tx, id, user)
    if (a.status !== 'ended') throw new UserError("Faqat yakunlangan auktsion natijasini tasdiqlash mumkin")
    let protocolId: string | null = null
    if (a.winnerId) {
      const [property] = a.propertyId ? await tx.select().from(properties).where(eq(properties.id, a.propertyId)).limit(1) : []
      const now = new Date()
      const doc = await generateDocument(tx, {
        kind: 'auction_protocol',
        referenceId: a.id,
        data: {
          number: `AUK-${a.lotNumber}`,
          date: now,
          lotNumber: a.lotNumber,
          auctionTitle: a.title,
          organizer: await loadDocParty(tx, a.createdById),
          winner: await loadDocParty(tx, a.winnerId),
          property: property ? toDocProperty(property) : null,
          startingPrice: a.startingPrice,
          finalPrice: a.currentPrice,
          bidCount: a.bidCount,
          endedAt: a.endsAt,
          paymentDueAt: a.paymentDueAt,
        },
      })
      protocolId = doc.id
      if (a.propertyId) {
        await tx.update(properties).set({ status: 'sold' }).where(eq(properties.id, a.propertyId))
        await cancelCompetingDeals(tx, a.propertyId)
      }
      pending.push({
        userIds: [a.winnerId],
        input: {
          kind: 'auction',
          title: 'Auktsion natijasi tasdiqlandi',
          body: `"${a.title}" (lot ${a.lotNumber}) natijalari bayonnomasi tayyor. Uni ko'rib chiqing va imzolang.`,
          link: `/auktsion/${a.id}`,
          channels: ['sms', 'email'],
        },
      })
    }
    await tx.update(auctions).set({ status: 'finalized' }).where(eq(auctions.id, a.id))
    await audit({ actorId: user.id, action: 'auction.finalize', entityType: 'auction', entityId: a.id, metadata: { winnerId: a.winnerId, protocolId } }, tx)
    await emitAuctionEvent(tx, a.id, { t: 'state', status: 'finalized' })
    return { protocolId }
  })
  await flushNotifications(pending)
  revalidatePath('/davlat-operator', 'layout')
  revalidatePath(`/auktsion/${id}`)
  return result
})
