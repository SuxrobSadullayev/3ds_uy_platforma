'use server'

import { enabledProviders } from '@/server/payments/providers'
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import { floorWithinBuilding, valuationFields } from '@/lib/avm/validation'
import { getDb, schema } from '@/lib/db'
import { holdingDetails } from '@/lib/db/schema-investor'
import { notify } from '@/lib/services/notify'
import { createPayment } from '@/lib/services/payments'
import { rateLimit } from '@/lib/rate-limit'
import { intInput, moneyInput, numInput, region, uuid } from '@/lib/validation/common'
import { currentWatchValue } from './queries'

const h = schema.holdings
const p = schema.properties

// ------------------------------------------------------------------ holdings

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Sanani tanlang")
  .refine((d) => !Number.isNaN(Date.parse(d)) && Date.parse(d) <= Date.now() + 86_400_000, "Sana kelajakda bo'lmasligi kerak")

const holdingSchema = z
  .object({
    id: uuid.optional(),
    propertyId: uuid.optional(),
    title: z.string().trim().min(3).max(160).optional(),
    ...valuationFields,
    // manual-only fields are optional here and required below when no platform property is linked
    type: valuationFields.type.optional(),
    region: region.optional(),
    district: valuationFields.district.optional(),
    areaM2: valuationFields.areaM2.optional(),
    rooms: valuationFields.rooms.optional(),
    purchasePrice: moneyInput.pipe(z.number().min(1, "Narxni kiriting")),
    purchaseDate: isoDate,
    expenses: moneyInput.optional(),
    sharePercent: numInput(0.01, 100).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.propertyId) return
    for (const key of ['title', 'type', 'region', 'district', 'areaM2', 'rooms'] as const) {
      if (v[key] === undefined) ctx.addIssue({ code: 'custom', path: [key], message: "Majburiy maydon" })
    }
    if (!floorWithinBuilding(v)) ctx.addIssue({ code: 'custom', path: ['floor'], message: "Qavat binoning qavatlar sonidan oshmasligi kerak" })
  })

/** Creates or updates a holding. Linked platform properties must come from the investor's completed deals. */
export const saveHolding = formAction(holdingSchema, async (input) => {
  const user = await requireUser('investor')
  const db = getDb()
  let base: { title: string; region: string; district: string; areaM2: number }
  let details: Omit<typeof holdingDetails.$inferInsert, 'holdingId'> | null = null
  if (input.propertyId) {
    const [owned] = await db
      .select({ title: p.title, region: p.region, district: p.district, areaM2: p.areaM2 })
      .from(schema.deals)
      .innerJoin(p, eq(p.id, schema.deals.propertyId))
      .where(and(eq(schema.deals.propertyId, input.propertyId), eq(schema.deals.buyerId, user.id), eq(schema.deals.status, 'completed')))
      .limit(1)
    if (!owned) throw new UserError("Bu mulk sizning yakunlangan bitimlaringiz orasida topilmadi")
    base = owned
  } else {
    // superRefine guarantees these are present
    base = { title: input.title!, region: input.region!, district: input.district!, areaM2: input.areaM2! }
    details = { type: input.type!, rooms: input.rooms!, floor: input.floor ?? null, totalFloors: input.totalFloors ?? null, yearBuilt: input.yearBuilt ?? null }
  }
  const values = {
    ...base,
    propertyId: input.propertyId ?? null,
    purchasePrice: input.purchasePrice,
    purchaseDate: input.purchaseDate,
    expenses: input.expenses ?? 0,
    sharePercent: input.sharePercent ?? 100,
  }
  await db.transaction(async (tx) => {
    let id = input.id
    if (id) {
      const [updated] = await tx.update(h).set(values).where(and(eq(h.id, id), eq(h.investorId, user.id))).returning({ id: h.id })
      if (!updated) throw new UserError('Mulk topilmadi')
      await tx.delete(holdingDetails).where(eq(holdingDetails.holdingId, id))
    } else {
      const [created] = await tx.insert(h).values({ ...values, investorId: user.id }).returning({ id: h.id })
      id = created!.id
    }
    if (details) await tx.insert(holdingDetails).values({ ...details, holdingId: id })
    await audit({ actorId: user.id, action: input.id ? 'holding.update' : 'holding.create', entityType: 'holding', entityId: id }, tx)
  })
  revalidatePath('/investor')
  redirect('/investor')
})

export const deleteHolding = action(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireUser('investor')
  const [deleted] = await getDb().delete(h).where(and(eq(h.id, id), eq(h.investorId, user.id))).returning({ id: h.id })
  if (!deleted) throw new UserError('Mulk topilmadi')
  await audit({ actorId: user.id, action: 'holding.delete', entityType: 'holding', entityId: id })
  revalidatePath('/investor')
})

// ------------------------------------------------------------------ resale

const resaleSchema = z.object({
  holdingId: uuid,
  type: valuationFields.type,
  title: z.string().trim().min(5).max(160),
  description: z.string().trim().min(20).max(5000),
  address: z.string().trim().min(5).max(300),
  areaM2: valuationFields.areaM2,
  rooms: valuationFields.rooms,
  price: moneyInput.pipe(z.number().min(1_000_000, "Narx juda kichik")),
})

/** Lists a holding for resale: creates a `pending` sale listing owned by the investor and alerts moderators. */
export const submitResale = formAction(resaleSchema, async (input) => {
  const user = await requireUser('investor')
  if (!(await rateLimit(`resale:${user.id}`, 10, 3600))) throw new UserError("Juda ko'p so'rov. Birozdan so'ng urinib ko'ring")
  await getDb().transaction(async (tx) => {
    const [holding] = await tx.select().from(h).where(and(eq(h.id, input.holdingId), eq(h.investorId, user.id))).for('update').limit(1)
    if (!holding) throw new UserError('Mulk topilmadi')
    if (holding.resaleListed) throw new UserError("Bu mulk allaqachon sotuvga qo'yilgan")
    const [created] = await tx
      .insert(p)
      .values({
        ownerId: user.id,
        type: input.type,
        dealType: 'sale',
        status: 'pending',
        title: input.title,
        description: input.description,
        region: holding.region,
        district: holding.district,
        address: input.address,
        areaM2: input.areaM2,
        rooms: input.rooms,
        price: input.price,
      })
      .returning({ id: p.id })
    await tx.update(h).set({ resaleListed: true }).where(eq(h.id, holding.id))
    await audit({ actorId: user.id, action: 'property.resale_submit', entityType: 'property', entityId: created!.id, metadata: { holdingId: holding.id } }, tx)
    const admins = await tx.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.role, 'super_admin'), eq(schema.users.status, 'active')))
    await notify(admins.map((a) => a.id), { kind: 'moderation', title: "Yangi e'lon moderatsiyada", body: `Investor qayta sotuvga qo'ydi: ${input.title}`, link: '/admin' }, tx)
  })
  revalidatePath('/investor')
  redirect('/investor?sotuv=1')
})

// ------------------------------------------------------------------ watchlist

/** Accepts a bare uuid or any URL/text containing one (e.g. a pasted /mulklar/<id> link). */
const propertyRef = z
  .string()
  .trim()
  .max(500)
  .transform((v) => v.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0]?.toLowerCase())
  .pipe(z.string({ error: "Mulk havolasi yoki ID noto'g'ri" }))

const watchSchema = z
  .object({
    mode: z.enum(['property', 'district']),
    favoriteId: uuid.optional(),
    propertyRef: propertyRef.optional(),
    region: region.optional(),
    district: z.string().trim().min(2).max(80).optional(),
    thresholdPercent: intInput(1, 50).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === 'property' && !v.favoriteId && !v.propertyRef) ctx.addIssue({ code: 'custom', path: ['propertyRef'], message: 'Mulkni tanlang' })
    if (v.mode === 'district' && !v.region) ctx.addIssue({ code: 'custom', path: ['region'], message: 'Viloyatni tanlang' })
    if (v.mode === 'district' && !v.district) ctx.addIssue({ code: 'custom', path: ['district'], message: 'Tumanni kiriting' })
  })

async function addWatch(userId: string, target: { propertyId: string } | { region: string; district: string }, thresholdPercent: number) {
  const db = getDb()
  if ('propertyId' in target) {
    const [prop] = await db.select({ status: p.status }).from(p).where(eq(p.id, target.propertyId)).limit(1)
    if (!prop || prop.status !== 'active') throw new UserError('Mulk topilmadi yoki faol emas')
    const [dup] = await db.select({ id: schema.watchlist.id }).from(schema.watchlist).where(and(eq(schema.watchlist.userId, userId), eq(schema.watchlist.propertyId, target.propertyId))).limit(1)
    if (dup) throw new UserError('Bu mulk allaqachon kuzatilmoqda')
  } else {
    const [dup] = await db
      .select({ id: schema.watchlist.id })
      .from(schema.watchlist)
      .where(and(eq(schema.watchlist.userId, userId), eq(schema.watchlist.region, target.region), eq(schema.watchlist.district, target.district)))
      .limit(1)
    if (dup) throw new UserError('Bu tuman allaqachon kuzatilmoqda')
  }
  const baseline = await currentWatchValue('propertyId' in target ? { propertyId: target.propertyId, region: null, district: null } : { propertyId: null, ...target })
  if (baseline === null || baseline <= 0) throw new UserError("Bu tumanda narx ma'lumotlari hali yo'q")
  const [row] = await db
    .insert(schema.watchlist)
    .values({ userId, ...target, thresholdPercent, baselineValue: Math.round(baseline), lastCheckedAt: new Date() })
    .returning({ id: schema.watchlist.id })
  await audit({ actorId: userId, action: 'watchlist.add', entityType: 'watchlist', entityId: row!.id })
  revalidatePath('/investor/kuzatuv')
}

export const addWatchItem = formAction(watchSchema, async (input) => {
  const user = await requireUser('investor')
  const threshold = input.thresholdPercent ?? 5
  if (input.mode === 'property') await addWatch(user.id, { propertyId: (input.favoriteId ?? input.propertyRef)! }, threshold)
  else await addWatch(user.id, { region: input.region!, district: input.district! }, threshold)
})

/** Programmatic "watch this property" (e.g. a button on the property page). */
export const watchProperty = action(z.object({ propertyId: uuid, thresholdPercent: intInput(1, 50).optional() }), async (input) => {
  const user = await requireUser('investor')
  await addWatch(user.id, { propertyId: input.propertyId }, input.thresholdPercent ?? 5)
})

export const removeWatchItem = action(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireUser('investor')
  const [deleted] = await getDb()
    .delete(schema.watchlist)
    .where(and(eq(schema.watchlist.id, id), eq(schema.watchlist.userId, user.id)))
    .returning({ id: schema.watchlist.id })
  if (!deleted) throw new UserError('Topilmadi')
  revalidatePath('/investor/kuzatuv')
})

// ------------------------------------------------------------------ fractional ownership

const buySchema = z.object({
  offeringId: uuid,
  shares: intInput(1, 1_000_000),
  provider: z.enum(schema.paymentProvider.enumValues),
})

/** Creates a payment for N shares; shares are granted by payment fulfillment, which re-checks availability. */
export const buyShares = formAction(buySchema, async (input) => {
  const user = await requireUser('investor')
  if (!(await enabledProviders()).includes(input.provider)) throw new UserError("Bu to'lov usuli mavjud emas")
  if (!(await rateLimit(`fractional:${user.id}`, 20, 3600))) throw new UserError("Juda ko'p so'rov. Birozdan so'ng urinib ko'ring")
  const [offering] = await getDb().select().from(schema.fractionalOfferings).where(eq(schema.fractionalOfferings.id, input.offeringId)).limit(1)
  if (!offering || offering.status !== 'open') throw new UserError('Taklif yopilgan yoki topilmadi')
  const remaining = offering.totalShares - offering.sharesSold
  if (input.shares > remaining) throw new UserError(`Faqat ${remaining} ta ulush qolgan`)
  const amount = input.shares * offering.pricePerShare
  if (!Number.isSafeInteger(amount)) throw new UserError("Summa juda katta")
  const { payment, checkoutUrl } = await createPayment({
    userId: user.id,
    purpose: 'fractional_shares',
    referenceId: offering.id,
    amount,
    provider: input.provider,
    returnPath: '/investor/fraksional',
  })
  await audit({ actorId: user.id, action: 'fractional.checkout', entityType: 'payment', entityId: payment.id, metadata: { offeringId: offering.id, shares: input.shares } })
  redirect(checkoutUrl)
})

const offeringSchema = z.object({
  propertyId: uuid,
  totalShares: intInput(2, 1_000_000),
  pricePerShare: moneyInput.pipe(z.number().min(1000, "Narx juda kichik")),
  expectedYieldPercent: numInput(0, 100),
})

/** Super admin only: opens a fractional offering on an active sale listing. */
export const createOffering = formAction(offeringSchema, async (input) => {
  const user = await requireUser('super_admin')
  await getDb().transaction(async (tx) => {
    const [prop] = await tx.select({ status: p.status, dealType: p.dealType }).from(p).where(eq(p.id, input.propertyId)).for('update').limit(1)
    if (!prop || prop.status !== 'active' || prop.dealType !== 'sale') throw new UserError("Mulk faol sotuv e'loni bo'lishi kerak")
    const [open] = await tx
      .select({ id: schema.fractionalOfferings.id })
      .from(schema.fractionalOfferings)
      .where(and(eq(schema.fractionalOfferings.propertyId, input.propertyId), eq(schema.fractionalOfferings.status, 'open')))
      .limit(1)
    if (open) throw new UserError('Bu mulk uchun ochiq taklif allaqachon mavjud')
    const [created] = await tx
      .insert(schema.fractionalOfferings)
      .values({ ...input, createdById: user.id })
      .returning({ id: schema.fractionalOfferings.id })
    await audit({ actorId: user.id, action: 'fractional.create', entityType: 'fractional_offering', entityId: created!.id, metadata: input }, tx)
  })
  revalidatePath('/investor/fraksional')
  redirect('/investor/fraksional')
})
