'use server'

import { and, asc, eq, inArray, ne } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { action, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import { getDb, schema } from '@/lib/db'
import { computeCommission } from '@/lib/payments/commission'
import { rateLimit } from '@/lib/rate-limit'
import { notify } from '@/lib/services/notify'
import { createPayment } from '@/lib/services/payments'
import { getSettings } from '@/lib/services/settings'
import { uuid } from '@/lib/validation/common'
import { enabledProviders } from '@/server/payments/providers'
import { cancelCompetingDeals, cancelDealTx, dealNumber, generateDealAct } from './service'
import { canDo, dealRole, OPEN_DEAL_STATUSES, RESERVING_DEAL_STATUSES } from './state'

/** Buyer starts a purchase of an active sale listing. Amount and commission are read from the DB, never from the client. */
export const startDeal = action(z.object({ propertyId: uuid }), async ({ propertyId }) => {
  const user = await requireUser('buyer', 'investor')
  if (!(await rateLimit(`deal:start:${user.id}`, 10, 3600))) throw new UserError("Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring")
  const settings = await getSettings()
  const result = await getDb().transaction(async (tx) => {
    const [property] = await tx.select().from(schema.properties).where(eq(schema.properties.id, propertyId)).for('update').limit(1)
    if (!property || property.status !== 'active' || property.dealType !== 'sale') throw new UserError('Bu mulk sotuvda emas')
    if (property.ownerId === user.id) throw new UserError("O'z mulkingizni sotib ololmaysiz")
    const [open] = await tx
      .select({ id: schema.deals.id })
      .from(schema.deals)
      .where(and(eq(schema.deals.propertyId, propertyId), eq(schema.deals.buyerId, user.id), inArray(schema.deals.status, [...OPEN_DEAL_STATUSES])))
      .limit(1)
    if (open) return { id: open.id, created: false }
    const [reserved] = await tx
      .select({ id: schema.deals.id })
      .from(schema.deals)
      .where(and(eq(schema.deals.propertyId, propertyId), inArray(schema.deals.status, [...RESERVING_DEAL_STATUSES])))
      .limit(1)
    if (reserved) throw new UserError('Bu mulk boshqa xaridor bilan bitim jarayonida')
    const [assignment] = await tx
      .select({ realtorId: schema.realtorAssignments.realtorId })
      .from(schema.realtorAssignments)
      .innerJoin(schema.users, eq(schema.realtorAssignments.realtorId, schema.users.id))
      .where(and(eq(schema.realtorAssignments.propertyId, propertyId), eq(schema.users.status, 'active'), ne(schema.users.id, user.id)))
      .orderBy(asc(schema.realtorAssignments.createdAt))
      .limit(1)
    const c = computeCommission(property.price, settings.commissionPercent, assignment ? settings.realtorCommissionPercent : null)
    const [deal] = await tx
      .insert(schema.deals)
      .values({
        propertyId,
        buyerId: user.id,
        sellerId: property.ownerId,
        realtorId: assignment?.realtorId ?? null,
        amount: c.amount,
        commissionPercent: c.commissionPercent,
        commissionAmount: c.commissionAmount,
        realtorCommissionAmount: c.realtorCommissionAmount,
      })
      .returning({ id: schema.deals.id })
    if (!deal) throw new Error('deal insert returned nothing')
    await audit({ actorId: user.id, action: 'deal.start', entityType: 'deal', entityId: deal.id, metadata: { propertyId, amount: c.amount } }, tx)
    await notify(
      [property.ownerId, ...(assignment ? [assignment.realtorId] : [])],
      { kind: 'deal', title: 'Yangi bitim', body: `"${property.title}" uchun xaridor bitim boshladi (${dealNumber(deal.id)}).`, link: `/bitimlar/${deal.id}`, channels: ['email'] },
      tx,
    )
    return { id: deal.id, created: true }
  })
  revalidatePath('/bitimlar')
  return result
})

/** Buyer pays the deal amount into escrow through a payment gateway. Returns the checkout URL. */
export const payDealEscrow = action(
  z.object({ dealId: uuid, provider: z.enum(['payme', 'click', 'uzum', 'manual']) }),
  async ({ dealId, provider }) => {
    const user = await requireUser()
    if (!(await enabledProviders()).includes(provider)) throw new UserError("Bu to'lov usuli hozir mavjud emas")
    if (!(await rateLimit(`deal:pay:${user.id}`, 20, 3600))) throw new UserError("Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring")
    const db = getDb()
    const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId)).limit(1)
    if (!deal) throw new UserError('Bitim topilmadi')
    const role = dealRole(deal, user.id, false)
    if (!role || !canDo('payEscrow', deal.status, role)) throw new UserError("Bu bosqichda to'lov qilib bo'lmaydi")
    const [property] = await db.select({ status: schema.properties.status }).from(schema.properties).where(eq(schema.properties.id, deal.propertyId)).limit(1)
    if (property?.status !== 'active') throw new UserError('Mulk endi sotuvda emas')
    const [reserved] = await db
      .select({ id: schema.deals.id })
      .from(schema.deals)
      .where(and(eq(schema.deals.propertyId, deal.propertyId), ne(schema.deals.id, deal.id), inArray(schema.deals.status, [...RESERVING_DEAL_STATUSES])))
      .limit(1)
    if (reserved) throw new UserError('Bu mulk boshqa xaridor bilan bitim jarayonida')
    // Void earlier unfinished attempts so at most one escrow payment can complete (gateways reject voided ones).
    await db
      .update(schema.payments)
      .set({ status: 'failed' })
      .where(and(eq(schema.payments.purpose, 'deal_escrow'), eq(schema.payments.referenceId, deal.id), eq(schema.payments.status, 'pending')))
    const { payment, checkoutUrl } = await createPayment({
      userId: user.id,
      purpose: 'deal_escrow',
      referenceId: deal.id,
      amount: deal.amount,
      provider,
      returnPath: `/bitimlar/${deal.id}`,
    })
    await audit({ actorId: user.id, action: 'deal.escrow_payment_start', entityType: 'deal', entityId: deal.id, metadata: { paymentId: payment.id, provider } })
    return { checkoutUrl }
  },
)

/** Either party cancels before the contract is signed. A paid escrow is marked refunded for a manual refund by an admin. */
export const cancelDeal = action(z.object({ dealId: uuid, reason: z.string().trim().max(500).optional() }), async ({ dealId, reason }) => {
  const user = await requireUser()
  const result = await getDb().transaction(async (tx) => {
    const [deal] = await tx.select().from(schema.deals).where(eq(schema.deals.id, dealId)).for('update').limit(1)
    if (!deal) throw new UserError('Bitim topilmadi')
    const role = dealRole(deal, user.id, false)
    if (!role || !canDo('cancel', deal.status, role)) throw new UserError("Bu bosqichda bitimni bekor qilib bo'lmaydi")
    const who = role === 'buyer' ? 'Xaridor' : 'Sotuvchi'
    return cancelDealTx(tx, deal, user.id, `${who} bitimni bekor qildi${reason ? `: ${reason}` : ''}`)
  })
  revalidatePath(`/bitimlar/${dealId}`)
  revalidatePath('/bitimlar')
  return result
})

/** Seller confirms the property was handed over: deal completed, property sold, acceptance act generated. */
export const confirmHandover = action(z.object({ dealId: uuid }), async ({ dealId }) => {
  const user = await requireUser()
  await getDb().transaction(async (tx) => {
    const [deal] = await tx.select().from(schema.deals).where(eq(schema.deals.id, dealId)).for('update').limit(1)
    if (!deal) throw new UserError('Bitim topilmadi')
    const role = dealRole(deal, user.id, false)
    if (!role || !canDo('confirmHandover', deal.status, role)) throw new UserError("Bu bosqichda bitimni yakunlab bo'lmaydi")
    const now = new Date()
    await tx.update(schema.deals).set({ status: 'completed', completedAt: now }).where(eq(schema.deals.id, deal.id))
    await tx.update(schema.properties).set({ status: 'sold' }).where(eq(schema.properties.id, deal.propertyId))
    await generateDealAct(tx, deal)
    await cancelCompetingDeals(tx, deal.propertyId, deal.id)
    await audit({ actorId: user.id, action: 'deal.complete', entityType: 'deal', entityId: deal.id, metadata: { propertyId: deal.propertyId, amount: deal.amount } }, tx)
    await notify(
      [deal.buyerId, ...(deal.realtorId ? [deal.realtorId] : [])],
      { kind: 'deal', title: 'Bitim yakunlandi', body: `Bitim ${dealNumber(deal.id)} yakunlandi. Qabul qilish-topshirish dalolatnomasi tayyor.`, link: `/bitimlar/${deal.id}`, channels: ['sms', 'email'] },
      tx,
    )
  })
  revalidatePath(`/bitimlar/${dealId}`)
  revalidatePath('/bitimlar')
})
