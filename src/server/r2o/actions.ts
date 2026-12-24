'use server'

import { cancelCompetingDeals, propertyBlocker } from '@/server/deals/service'
import { enabledProviders } from '@/server/payments/providers'
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import type { SessionUser } from '@/lib/auth/session'
import { getDb, schema, type Tx } from '@/lib/db'
import { formatMoney } from '@/lib/format'
import { tashkentDateKey } from '@/lib/realtor/calendar'
import {
  buildR2oSchedule,
  buyoutAfter,
  R2O_DEFAULT_EQUITY_PERCENT,
  R2O_DEFAULT_MIN_MONTHS,
  R2O_MAX_TERM_MONTHS,
  R2O_MAX_TOTAL_MONTHS,
} from '@/lib/r2o/schedule'
import { notify } from '@/lib/services/notify'
import { createPayment } from '@/lib/services/payments'
import { rateLimit } from '@/lib/rate-limit'
import { intInput, uuid } from '@/lib/validation/common'
import { generateDocument, loadDocParty, toDocProperty } from '@/server/documents/service'

const { properties, r2oAgreements, r2oInstallments, users } = schema

const LIVE = ['active', 'extended'] as const

function docNumber(prefix: string, id: string): string {
  return `${prefix}-${new Date().getFullYear()}-${id.slice(0, 8).toUpperCase()}`
}

/** Locks the agreement row and checks the caller is its seller (or super admin). */
async function lockForSeller(tx: Tx, id: string, user: SessionUser) {
  const [a] = await tx.select().from(r2oAgreements).where(eq(r2oAgreements.id, id)).for('update').limit(1)
  if (!a || (a.sellerId !== user.id && user.role !== 'super_admin')) throw new UserError('Shartnoma topilmadi')
  return a
}

function revalidateR2o(id?: string) {
  revalidatePath('/rent-to-own', 'layout')
  if (id) revalidatePath(`/rent-to-own/${id}`)
}

const applySchema = z.object({ propertyId: uuid, termMonths: intInput(1, R2O_MAX_TERM_MONTHS) })

export const applyR2o = formAction(applySchema, async (input) => {
  const user = await requireUser()
  if (!(await rateLimit(`r2o-apply:${user.id}`, 10, 3600))) throw new UserError("Juda ko'p ariza. Bir soatdan so'ng qayta urinib ko'ring")
  const id = await getDb().transaction(async (tx) => {
    // Serialize applications per property so duplicate / busy checks hold.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`r2o:${input.propertyId}`}))`)
    const [p] = await tx
      .select()
      .from(properties)
      .where(and(eq(properties.id, input.propertyId), eq(properties.status, 'active'), eq(properties.r2oEnabled, true)))
      .limit(1)
    if (!p || !p.r2oMonthlyPayment) throw new UserError('Mulk Rent-to-Own uchun mavjud emas')
    if (p.ownerId === user.id) throw new UserError("O'z mulkingizga ariza bera olmaysiz")
    const minMonths = p.r2oMinMonths ?? R2O_DEFAULT_MIN_MONTHS
    if (input.termMonths < minMonths) throw new UserError(`Muddat kamida ${minMonths} oy bo'lishi kerak`)
    const existing = await tx
      .select({ tenantId: r2oAgreements.tenantId, status: r2oAgreements.status })
      .from(r2oAgreements)
      .where(and(eq(r2oAgreements.propertyId, p.id), inArray(r2oAgreements.status, ['pending', ...LIVE])))
    if (existing.some((e) => e.status !== 'pending')) throw new UserError('Bu mulk bo\'yicha faol shartnoma mavjud')
    if (existing.some((e) => e.tenantId === user.id)) throw new UserError('Bu mulk bo\'yicha arizangiz allaqachon mavjud')
    const [row] = await tx
      .insert(r2oAgreements)
      .values({
        propertyId: p.id,
        tenantId: user.id,
        sellerId: p.ownerId,
        // Price lock: the listing price at application time is fixed for the whole agreement.
        lockedPrice: p.price,
        monthlyPayment: p.r2oMonthlyPayment,
        equityPercent: R2O_DEFAULT_EQUITY_PERCENT,
        termMonths: input.termMonths,
        startDate: tashkentDateKey(new Date()),
      })
      .returning({ id: r2oAgreements.id })
    if (!row) throw new Error('insert returned nothing')
    await audit({ actorId: user.id, action: 'r2o.apply', entityType: 'r2o_agreement', entityId: row.id, metadata: { termMonths: input.termMonths } }, tx)
    await notify(
      [p.ownerId],
      {
        kind: 'r2o.application',
        title: 'Yangi Rent-to-Own arizasi',
        body: `${user.fullName}: "${p.title}", ${input.termMonths} oy, oyiga ${formatMoney(p.r2oMonthlyPayment)}`,
        link: `/rent-to-own/${row.id}`,
        channels: ['sms', 'email'],
      },
      tx,
    )
    return row.id
  })
  revalidateR2o()
  redirect(`/rent-to-own/${id}`)
})

const approveSchema = z.object({ id: uuid, equityPercent: intInput(0, 100) })

export const approveAgreement = formAction(approveSchema, async (input) => {
  const user = await requireUser()
  await getDb().transaction(async (tx) => {
    const a = await lockForSeller(tx, input.id, user)
    if (a.status !== 'pending') throw new UserError('Faqat kutilayotgan arizani tasdiqlash mumkin')
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`r2o:${a.propertyId}`}))`)
    const [tenant] = await tx.select({ kycStatus: users.kycStatus }).from(users).where(eq(users.id, a.tenantId)).limit(1)
    if (tenant?.kycStatus !== 'verified') throw new UserError("Ijarachi shaxsini tasdiqlamagan (KYC). Tasdiqlangandan so'ng faollashtiring")
    const [busy] = await tx
      .select({ id: r2oAgreements.id })
      .from(r2oAgreements)
      .where(and(eq(r2oAgreements.propertyId, a.propertyId), inArray(r2oAgreements.status, [...LIVE])))
      .limit(1)
    if (busy) throw new UserError("Bu mulk bo'yicha boshqa faol shartnoma mavjud")
    const blocked = await propertyBlocker(tx, a.propertyId)
    if (blocked) throw new UserError(blocked)
    const [property] = await tx.select().from(properties).where(eq(properties.id, a.propertyId)).limit(1)
    if (!property) throw new UserError('Mulk topilmadi')

    const startDate = tashkentDateKey(new Date())
    const schedule = buildR2oSchedule({ lockedPrice: a.lockedPrice, monthlyPayment: a.monthlyPayment, equityPercent: input.equityPercent, termMonths: a.termMonths, startDate })
    await tx.update(r2oAgreements).set({ status: 'active', equityPercent: input.equityPercent, startDate }).where(eq(r2oAgreements.id, a.id))
    await tx.insert(r2oInstallments).values(schedule.rows.map((r) => ({ agreementId: a.id, seq: r.seq, dueDate: r.dueDate, amount: r.amount })))

    const [seller, tenantParty] = await Promise.all([loadDocParty(tx, a.sellerId), loadDocParty(tx, a.tenantId)])
    const docProperty = toDocProperty(property)
    const number = docNumber('R2O', a.id)
    await generateDocument(tx, {
      kind: 'r2o_contract',
      referenceId: a.id,
      data: { number, date: new Date(), seller, tenant: tenantParty, property: docProperty, lockedPrice: a.lockedPrice, monthlyPayment: a.monthlyPayment, equityPercent: input.equityPercent, termMonths: a.termMonths, startDate: new Date(`${startDate}T00:00:00+05:00`) },
    })
    await generateDocument(tx, {
      kind: 'payment_schedule',
      referenceId: a.id,
      data: { number, date: new Date(), payer: tenantParty, payee: seller, property: docProperty, rows: schedule.rows.map((r) => ({ seq: r.seq, dueDate: new Date(`${r.dueDate}T00:00:00+05:00`), amount: r.amount })) },
    })

    // One tenant per property: other pending applications are closed.
    const others = await tx
      .update(r2oAgreements)
      .set({ status: 'cancelled' })
      .where(and(eq(r2oAgreements.propertyId, a.propertyId), eq(r2oAgreements.status, 'pending'), ne(r2oAgreements.id, a.id)))
      .returning({ id: r2oAgreements.id, tenantId: r2oAgreements.tenantId })
    for (const o of others) await audit({ actorId: user.id, action: 'r2o.cancel', entityType: 'r2o_agreement', entityId: o.id, metadata: { reason: 'property_taken' } }, tx)
    if (others.length) {
      await notify(
        others.map((o) => o.tenantId),
        { kind: 'r2o.status', title: 'Rent-to-Own arizasi yopildi', body: `"${property.title}" boshqa ijarachi bilan shartnoma tuzildi.`, link: '/rent-to-own/mening' },
        tx,
      )
    }
    await audit({ actorId: user.id, action: 'r2o.approve', entityType: 'r2o_agreement', entityId: a.id, metadata: { equityPercent: input.equityPercent, startDate } }, tx)
    await notify(
      [a.tenantId],
      {
        kind: 'r2o.status',
        title: 'Rent-to-Own shartnomasi faollashtirildi',
        body: `"${property.title}": birinchi to'lov ${formatMoney(a.monthlyPayment)}, muddati ${startDate}. Shartnomani imzolang.`,
        link: `/rent-to-own/${a.id}`,
        channels: ['sms', 'email'],
      },
      tx,
    )
  })
  revalidateR2o(input.id)
})

const cancelSchema = z.object({ id: uuid, reason: z.string().trim().max(1000).optional() })

/** Seller: reject a pending application or cancel a live agreement. Tenant: withdraw a pending application. */
export const cancelAgreement = action(cancelSchema, async (input) => {
  const user = await requireUser()
  await getDb().transaction(async (tx) => {
    const [a] = await tx.select().from(r2oAgreements).where(eq(r2oAgreements.id, input.id)).for('update').limit(1)
    if (!a) throw new UserError('Shartnoma topilmadi')
    const isSeller = a.sellerId === user.id || user.role === 'super_admin'
    const isTenant = a.tenantId === user.id
    const allowed = (isSeller && (a.status === 'pending' || a.status === 'active' || a.status === 'extended')) || (isTenant && a.status === 'pending')
    if (!allowed) throw new UserError("Bu shartnomani bekor qilib bo'lmaydi")
    await tx.update(r2oAgreements).set({ status: 'cancelled' }).where(eq(r2oAgreements.id, a.id))
    await audit({ actorId: user.id, action: a.status === 'pending' ? 'r2o.reject' : 'r2o.cancel', entityType: 'r2o_agreement', entityId: a.id, metadata: { reason: input.reason ?? null } }, tx)
    await notify(
      [isTenant && !isSeller ? a.sellerId : a.tenantId],
      {
        kind: 'r2o.status',
        title: a.status === 'pending' ? 'Rent-to-Own arizasi yopildi' : 'Rent-to-Own shartnomasi bekor qilindi',
        body: input.reason ? `Sabab: ${input.reason}` : 'Batafsil ma\'lumot uchun shartnoma sahifasini oching.',
        link: `/rent-to-own/${a.id}`,
        channels: ['email'],
      },
      tx,
    )
  })
  revalidateR2o(input.id)
})

const extendSchema = z.object({ id: uuid, months: intInput(1, 60) })

export const extendAgreement = formAction(extendSchema, async (input) => {
  const user = await requireUser()
  await getDb().transaction(async (tx) => {
    const a = await lockForSeller(tx, input.id, user)
    if (a.status !== 'active' && a.status !== 'extended') throw new UserError('Faqat faol shartnomani uzaytirish mumkin')
    const termMonths = a.termMonths + input.months
    if (termMonths > R2O_MAX_TOTAL_MONTHS) throw new UserError(`Umumiy muddat ${R2O_MAX_TOTAL_MONTHS} oydan oshmasligi kerak`)
    const schedule = buildR2oSchedule({ lockedPrice: a.lockedPrice, monthlyPayment: a.monthlyPayment, equityPercent: a.equityPercent, termMonths, startDate: a.startDate })
    const added = schedule.rows.filter((r) => r.seq > a.termMonths)
    await tx.insert(r2oInstallments).values(added.map((r) => ({ agreementId: a.id, seq: r.seq, dueDate: r.dueDate, amount: r.amount })))
    await tx.update(r2oAgreements).set({ status: 'extended', termMonths }).where(eq(r2oAgreements.id, a.id))
    await audit({ actorId: user.id, action: 'r2o.extend', entityType: 'r2o_agreement', entityId: a.id, metadata: { months: input.months, termMonths } }, tx)
    await notify(
      [a.tenantId],
      { kind: 'r2o.status', title: 'Rent-to-Own shartnomasi uzaytirildi', body: `+${input.months} oy, yangi muddat: ${termMonths} oy.`, link: `/rent-to-own/${a.id}`, channels: ['sms', 'email'] },
      tx,
    )
  })
  revalidateR2o(input.id)
})

/** Seller confirms the buyout amount was received: agreement purchased, property sold, transfer act generated. */
export const completePurchase = action(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireUser()
  await getDb().transaction(async (tx) => {
    const a = await lockForSeller(tx, id, user)
    if (a.status !== 'active' && a.status !== 'extended') throw new UserError('Faqat faol shartnoma bo\'yicha sotuvni yakunlash mumkin')
    const [{ paid } = { paid: 0 }] = await tx
      .select({ paid: sql<number>`count(*)::int` })
      .from(r2oInstallments)
      .where(and(eq(r2oInstallments.agreementId, a.id), eq(r2oInstallments.status, 'paid')))
    const buyout = buyoutAfter(a.lockedPrice, a.monthlyPayment, a.equityPercent, paid)
    const [current] = await tx.select({ status: properties.status }).from(properties).where(eq(properties.id, a.propertyId)).for('update').limit(1)
    if (current?.status !== 'active') throw new UserError('Mulk endi sotuvda emas')
    const [property] = await tx.update(properties).set({ status: 'sold' }).where(eq(properties.id, a.propertyId)).returning()
    if (!property) throw new UserError('Mulk topilmadi')
    await cancelCompetingDeals(tx, a.propertyId)
    await tx.update(r2oAgreements).set({ status: 'purchased' }).where(eq(r2oAgreements.id, a.id))
    const [seller, tenant] = await Promise.all([loadDocParty(tx, a.sellerId), loadDocParty(tx, a.tenantId)])
    await generateDocument(tx, {
      kind: 'act',
      referenceId: a.id,
      data: { number: docNumber('ACT', a.id), date: new Date(), transferor: seller, receiver: tenant, property: toDocProperty(property), contractNumber: docNumber('R2O', a.id), amount: buyout },
    })
    await audit({ actorId: user.id, action: 'r2o.purchase', entityType: 'r2o_agreement', entityId: a.id, metadata: { buyout, paidInstallments: paid } }, tx)
    await notify(
      [a.tenantId],
      { kind: 'r2o.status', title: 'Tabriklaymiz! Mulk sizniki', body: `"${property.title}" sotib olish yakunlandi. Qabul qilish-topshirish dalolatnomasini imzolang.`, link: `/rent-to-own/${a.id}`, channels: ['sms', 'email'] },
      tx,
    )
  })
  revalidateR2o(id)
})

/** Tenant asks the seller to finalize the purchase now (early or end-of-term buyout). */
export const requestBuyout = action(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireUser()
  if (!(await rateLimit(`r2o-buyout:${user.id}:${id}`, 3, 24 * 3600))) throw new UserError("So'rov allaqachon yuborilgan. Sotuvchi javobini kuting")
  const db = getDb()
  const [a] = await db
    .select({ agreement: r2oAgreements, title: properties.title })
    .from(r2oAgreements)
    .innerJoin(properties, eq(properties.id, r2oAgreements.propertyId))
    .where(and(eq(r2oAgreements.id, id), eq(r2oAgreements.tenantId, user.id), inArray(r2oAgreements.status, [...LIVE])))
    .limit(1)
  if (!a) throw new UserError('Shartnoma topilmadi')
  const [{ paid } = { paid: 0 }] = await db
    .select({ paid: sql<number>`count(*)::int` })
    .from(r2oInstallments)
    .where(and(eq(r2oInstallments.agreementId, id), eq(r2oInstallments.status, 'paid')))
  const g = a.agreement
  const buyout = buyoutAfter(g.lockedPrice, g.monthlyPayment, g.equityPercent, paid)
  await notify([g.sellerId], {
    kind: 'r2o.buyout_request',
    title: "Mulkni sotib olish so'rovi",
    body: `${user.fullName} "${a.title}" ni sotib olmoqchi. Qoldiq summa: ${formatMoney(buyout)} (${paid}/${g.termMonths} to'lov).`,
    link: `/rent-to-own/${id}`,
    channels: ['sms', 'email'],
  })
  await audit({ actorId: user.id, action: 'r2o.buyout_request', entityType: 'r2o_agreement', entityId: id, metadata: { buyout, paid } })
})

const paySchema = z.object({ agreementId: uuid, provider: z.enum(schema.paymentProvider.enumValues) })

/** Tenant pays the earliest unpaid instalment; the amount always comes from the DB. */
export const payInstallment = formAction(paySchema, async (input) => {
  const user = await requireUser()
  if (!(await enabledProviders()).includes(input.provider)) throw new UserError("Tanlangan to'lov tizimi mavjud emas")
  if (!(await rateLimit(`r2o-pay:${user.id}`, 20, 3600))) throw new UserError("Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring")
  const db = getDb()
  const [a] = await db
    .select({ id: r2oAgreements.id })
    .from(r2oAgreements)
    .where(and(eq(r2oAgreements.id, input.agreementId), eq(r2oAgreements.tenantId, user.id), inArray(r2oAgreements.status, [...LIVE])))
    .limit(1)
  if (!a) throw new UserError('Shartnoma topilmadi yoki faol emas')
  const [next] = await db
    .select({ id: r2oInstallments.id, amount: r2oInstallments.amount })
    .from(r2oInstallments)
    .where(and(eq(r2oInstallments.agreementId, a.id), inArray(r2oInstallments.status, ['due', 'overdue'])))
    .orderBy(asc(r2oInstallments.seq))
    .limit(1)
  if (!next) throw new UserError("To'lanmagan to'lov qolmagan")
  const { payment, checkoutUrl } = await createPayment({
    userId: user.id,
    purpose: 'r2o_installment',
    referenceId: next.id,
    amount: next.amount,
    provider: input.provider,
    returnPath: `/rent-to-own/${a.id}`,
  })
  await audit({ actorId: user.id, action: 'r2o.payment_start', entityType: 'r2o_agreement', entityId: a.id, metadata: { installmentId: next.id, paymentId: payment.id } })
  redirect(checkoutUrl)
})
