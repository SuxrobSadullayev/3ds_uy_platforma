'use server'

import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import { getDb, schema } from '@/lib/db'
import { formatMoney } from '@/lib/format'
import { ACTIVE_MORTGAGE_STATUSES, checkApplication, minDownPayment, WITHDRAWABLE_STATUSES, type ApplicationError } from '@/lib/mortgage/rules'
import { notify } from '@/lib/services/notify'
import { rateLimit } from '@/lib/rate-limit'
import { intInput, moneyInput, uuid } from '@/lib/validation/common'

const { mortgageProducts, mortgageApplications, organizations, properties, users } = schema

const applySchema = z.object({
  productId: uuid,
  propertyId: uuid.optional(),
  propertyPrice: moneyInput.optional(),
  downPayment: moneyInput,
  termMonths: intInput(1, 600),
  monthlyIncome: moneyInput,
})

export const applyMortgage = formAction(applySchema, async (input) => {
  const user = await requireUser()
  if (!(await rateLimit(`mortgage-apply:${user.id}`, 10, 3600))) {
    throw new UserError("Juda ko'p ariza. Bir soatdan so'ng qayta urinib ko'ring")
  }
  const db = getDb()
  const id = await db.transaction(async (tx) => {
    const [product] = await tx
      .select({ product: mortgageProducts, orgId: organizations.id, orgName: organizations.name })
      .from(mortgageProducts)
      .innerJoin(organizations, eq(organizations.id, mortgageProducts.organizationId))
      .where(and(eq(mortgageProducts.id, input.productId), eq(mortgageProducts.active, true), eq(organizations.status, 'active')))
      .limit(1)
    if (!product) throw new UserError('Ipoteka mahsuloti topilmadi yoki faol emas')

    let price = input.propertyPrice
    if (input.propertyId) {
      const [property] = await tx
        .select({ price: properties.price, ownerId: properties.ownerId })
        .from(properties)
        .where(and(eq(properties.id, input.propertyId), eq(properties.status, 'active'), eq(properties.dealType, 'sale')))
        .limit(1)
      if (!property) throw new UserError('Mulk topilmadi yoki sotuvda emas')
      if (property.ownerId === user.id) throw new UserError("O'z mulkingiz uchun ipoteka so'ray olmaysiz")
      price = property.price
    }
    if (price === undefined) throw new UserError('Mulk narxini kiriting')

    const app = { propertyPrice: price, downPayment: input.downPayment, termMonths: input.termMonths, monthlyIncome: input.monthlyIncome }
    const err = checkApplication(product.product, app)
    if (err) throw new UserError(errorText(err, product.product, price))

    // Serialize concurrent submissions of the same user+product so the duplicate check holds.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`mortgage:${user.id}:${input.productId}`}))`)
    const [dup] = await tx
      .select({ id: mortgageApplications.id })
      .from(mortgageApplications)
      .where(
        and(
          eq(mortgageApplications.applicantId, user.id),
          eq(mortgageApplications.productId, input.productId),
          input.propertyId ? eq(mortgageApplications.propertyId, input.propertyId) : isNull(mortgageApplications.propertyId),
          inArray(mortgageApplications.status, [...ACTIVE_MORTGAGE_STATUSES]),
        ),
      )
      .limit(1)
    if (dup) throw new UserError('Bu mahsulot va mulk bo\'yicha faol arizangiz bor')

    const [row] = await tx
      .insert(mortgageApplications)
      .values({ applicantId: user.id, productId: input.productId, propertyId: input.propertyId ?? null, ...app })
      .returning({ id: mortgageApplications.id })
    if (!row) throw new Error('insert returned nothing')
    await audit({ actorId: user.id, action: 'mortgage.submitted', entityType: 'mortgage_application', entityId: row.id }, tx)

    const bankUsers = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.organizationId, product.orgId), eq(users.role, 'bank'), eq(users.status, 'active')))
    await notify(
      bankUsers.map((u) => u.id),
      {
        kind: 'mortgage.new',
        title: 'Yangi ipoteka arizasi',
        body: `${product.product.name}: ${formatMoney(price - input.downPayment)}, ${input.termMonths} oy`,
        link: `/bank/arizalar/${row.id}`,
        channels: ['email'],
      },
      tx,
    )
    return row.id
  })
  revalidatePath('/ipoteka/arizalar')
  revalidatePath('/bank', 'layout')
  return { id }
})

function errorText(err: ApplicationError, p: { minDownPaymentPercent: number; maxTermMonths: number; maxAmount: number }, price: number): string {
  switch (err) {
    case 'price':
      return "Mulk narxi noto'g'ri"
    case 'downPaymentMin':
      return `Boshlang'ich to'lov kamida ${p.minDownPaymentPercent}% (${formatMoney(minDownPayment(price, p.minDownPaymentPercent))}) bo'lishi kerak`
    case 'downPaymentMax':
      return "Boshlang'ich to'lov mulk narxidan kam bo'lishi kerak"
    case 'termMin':
      return 'Muddat kamida 6 oy'
    case 'termMax':
      return `Bu mahsulot uchun maksimal muddat ${p.maxTermMonths} oy`
    case 'amountMax':
      return `Kredit summasi ${formatMoney(p.maxAmount)} dan oshmasligi kerak`
    case 'income':
      return 'Oylik daromadni kiriting'
  }
}

export const withdrawApplication = action(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireUser()
  await getDb().transaction(async (tx) => {
    const [row] = await tx
      .update(mortgageApplications)
      .set({ status: 'withdrawn' })
      .where(
        and(eq(mortgageApplications.id, id), eq(mortgageApplications.applicantId, user.id), inArray(mortgageApplications.status, [...WITHDRAWABLE_STATUSES])),
      )
      .returning({ id: mortgageApplications.id })
    if (!row) throw new UserError("Arizani qaytarib olib bo'lmaydi")
    await audit({ actorId: user.id, action: 'mortgage.withdrawn', entityType: 'mortgage_application', entityId: id }, tx)
  })
  revalidatePath('/ipoteka/arizalar')
  revalidatePath('/bank', 'layout')
})
