'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import type { SessionUser } from '@/lib/auth/session'
import { getDb, schema } from '@/lib/db'
import { formatMoney } from '@/lib/format'
import { canBankMove, type MortgageStatus } from '@/lib/mortgage/rules'
import { notify } from '@/lib/services/notify'
import { checkbox, intInput, moneyInput, numInput, uuid } from '@/lib/validation/common'

const { organizations, mortgageProducts, mortgageApplications } = schema

/** Bank user whose organization is an active bank; returns its id. */
async function requireActiveBank(): Promise<{ user: SessionUser; orgId: string }> {
  const user = await requireUser('bank')
  if (!user.organizationId) throw new UserError('Bank tashkiloti biriktirilmagan')
  const [org] = await getDb()
    .select({ id: organizations.id, status: organizations.status })
    .from(organizations)
    .where(and(eq(organizations.id, user.organizationId), eq(organizations.type, 'bank')))
    .limit(1)
  if (!org) throw new UserError('Bank tashkiloti biriktirilmagan')
  if (org.status !== 'active') throw new UserError('Tashkilot hali tasdiqlanmagan yoki bloklangan')
  return { user, orgId: org.id }
}

const productSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(2).max(120),
  annualRatePercent: numInput(0, 60),
  maxTermMonths: intInput(6, 360),
  minDownPaymentPercent: intInput(0, 90),
  maxAmount: moneyInput.pipe(z.number().min(1_000_000, "Kamida 1 000 000 so'm")),
  active: checkbox,
})

export const saveProduct = formAction(productSchema, async (input) => {
  const { user, orgId } = await requireActiveBank()
  const db = getDb()
  const values = {
    name: input.name,
    annualRatePercent: input.annualRatePercent,
    maxTermMonths: input.maxTermMonths,
    minDownPaymentPercent: input.minDownPaymentPercent,
    maxAmount: input.maxAmount,
    active: input.active,
  }
  const id = await db.transaction(async (tx) => {
    let productId = input.id
    if (productId) {
      const [row] = await tx
        .update(mortgageProducts)
        .set(values)
        .where(and(eq(mortgageProducts.id, productId), eq(mortgageProducts.organizationId, orgId)))
        .returning({ id: mortgageProducts.id })
      if (!row) throw new UserError('Mahsulot topilmadi')
    } else {
      const [row] = await tx.insert(mortgageProducts).values({ ...values, organizationId: orgId }).returning({ id: mortgageProducts.id })
      productId = row?.id
    }
    await audit({ actorId: user.id, action: input.id ? 'mortgage_product.update' : 'mortgage_product.create', entityType: 'mortgage_product', entityId: productId, metadata: values }, tx)
    return productId ?? ''
  })
  revalidatePath('/bank', 'layout')
  revalidatePath('/ipoteka')
  return { id }
})

export const setProductActive = action(z.object({ id: uuid, active: z.boolean() }), async ({ id, active }) => {
  const { user, orgId } = await requireActiveBank()
  await getDb().transaction(async (tx) => {
    const [row] = await tx
      .update(mortgageProducts)
      .set({ active })
      .where(and(eq(mortgageProducts.id, id), eq(mortgageProducts.organizationId, orgId)))
      .returning({ id: mortgageProducts.id })
    if (!row) throw new UserError('Mahsulot topilmadi')
    await audit({ actorId: user.id, action: active ? 'mortgage_product.activate' : 'mortgage_product.deactivate', entityType: 'mortgage_product', entityId: id }, tx)
  })
  revalidatePath('/bank', 'layout')
  revalidatePath('/ipoteka')
})

const decisionSchema = z
  .object({
    id: uuid,
    to: z.enum(['reviewing', 'pre_approved', 'approved', 'rejected']),
    rate: numInput(0, 60).optional(),
    note: z.string().trim().max(2000).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.to === 'pre_approved' && v.rate === undefined) ctx.addIssue({ code: 'custom', path: ['rate'], message: 'Foiz stavkasini kiriting' })
    if (v.to === 'rejected' && !v.note) ctx.addIssue({ code: 'custom', path: ['note'], message: 'Rad etish sababini yozing' })
  })

const STATUS_TEXT: Record<MortgageStatus, string> = {
  submitted: 'yuborildi',
  reviewing: "ko'rib chiqilmoqda",
  pre_approved: 'dastlabki tasdiqlandi',
  approved: 'tasdiqlandi',
  rejected: 'rad etildi',
  withdrawn: 'qaytarib olindi',
}

export const decideApplication = formAction(decisionSchema, async (input) => {
  const { user, orgId } = await requireActiveBank()
  await getDb().transaction(async (tx) => {
    const [row] = await tx
      .select({ app: mortgageApplications, productRate: mortgageProducts.annualRatePercent, productName: mortgageProducts.name, orgName: organizations.name })
      .from(mortgageApplications)
      .innerJoin(mortgageProducts, eq(mortgageProducts.id, mortgageApplications.productId))
      .innerJoin(organizations, eq(organizations.id, mortgageProducts.organizationId))
      .where(and(eq(mortgageApplications.id, input.id), eq(mortgageProducts.organizationId, orgId)))
      .for('update', { of: mortgageApplications })
      .limit(1)
    if (!row) throw new UserError('Ariza topilmadi')
    if (!canBankMove(row.app.status, input.to)) throw new UserError("Arizaning joriy holatida bu amalni bajarib bo'lmaydi")
    const decided = input.to === 'approved' || input.to === 'rejected' || input.to === 'pre_approved'
    const rate = input.to === 'rejected' ? null : (input.rate ?? row.app.approvedRatePercent ?? (input.to === 'approved' ? row.productRate : null))
    await tx
      .update(mortgageApplications)
      .set({
        status: input.to,
        approvedRatePercent: rate,
        decisionNote: input.note ?? row.app.decisionNote,
        ...(decided ? { decidedById: user.id, decidedAt: new Date() } : {}),
      })
      .where(eq(mortgageApplications.id, row.app.id))
    await audit(
      { actorId: user.id, action: `mortgage.${input.to}`, entityType: 'mortgage_application', entityId: row.app.id, metadata: { from: row.app.status, rate, note: input.note ?? null } },
      tx,
    )
    const amount = formatMoney(row.app.propertyPrice - row.app.downPayment)
    await notify(
      [row.app.applicantId],
      {
        kind: 'mortgage.status',
        title: `Ipoteka arizasi ${STATUS_TEXT[input.to]}`,
        body: `${row.orgName} — ${row.productName}, ${amount}${rate !== null ? `, ${rate}%` : ''}${input.note ? `. ${input.note}` : ''}`,
        link: '/ipoteka/arizalar',
        channels: ['sms', 'email'],
      },
      tx,
    )
  })
  revalidatePath('/bank', 'layout')
  revalidatePath('/ipoteka/arizalar')
})
