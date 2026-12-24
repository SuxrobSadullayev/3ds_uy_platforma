'use server'

import { enabledProviders } from '@/server/payments/providers'
import { and, asc, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { changedCoreFields, listingSchema, toPropertyColumns } from '@/lib/company/listing-schema'
import { annotationsSchema, makeCover, moveItem } from '@/lib/company/media'
import { canOccupySlot, decideSubscription, effectivePlan, PLAN_IDS, PLANS } from '@/lib/company/plans'
import { getDb, schema, type Tx } from '@/lib/db'
import { formatDate } from '@/lib/format'
import { notify } from '@/lib/services/notify'
import { createPayment } from '@/lib/services/payments'
import { getSettings } from '@/lib/services/settings'
import { deleteObject } from '@/lib/services/storage'
import { lockOwnedProperty, occupiedSlots, requireActiveCompany } from './context'

const id = z.string().uuid()

async function notifyModerators(tx: Tx, propertyId: string, title: string): Promise<void> {
  const admins = await tx
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(eq(schema.users.role, 'super_admin'), eq(schema.users.status, 'active')))
  await notify(
    admins.map((a) => a.id),
    { kind: 'moderation', title: "Yangi e'lon moderatsiyada", body: `"${title.slice(0, 120)}" e'loni tekshiruvni kutmoqda.`, link: `/admin/moderatsiya?property=${propertyId}` },
    tx,
  )
}

function revalidateCabinet(propertyId?: string): void {
  revalidatePath('/kompaniya', 'layout')
  if (propertyId) revalidatePath(`/mulklar/${propertyId}`)
}

// ---------------------------------------------------------------- listings

/**
 * Creates or updates a listing (one call per wizard save). Status is kept, except that changing
 * core fields of an active listing sends it back to moderation. Price changes are recorded.
 */
export const saveListing = action(z.object({ id: id.optional(), data: listingSchema }), async ({ id: propertyId, data }) => {
  const { user, org } = await requireActiveCompany()
  const cols = toPropertyColumns(data)

  const result = await getDb().transaction(async (tx) => {
    if (!propertyId) {
      const [created] = await tx
        .insert(schema.properties)
        .values({ ...cols, ownerId: user.id, organizationId: org.id, status: 'draft' })
        .returning({ id: schema.properties.id, status: schema.properties.status })
      if (!created) throw new Error('property insert returned nothing')
      await tx.insert(schema.priceHistory).values({ propertyId: created.id, price: cols.price })
      await audit({ actorId: user.id, action: 'property.create', entityType: 'property', entityId: created.id }, tx)
      return { id: created.id, status: created.status, sentToModeration: false }
    }

    const before = await lockOwnedProperty(tx, user.id, propertyId)
    if (before.status === 'sold') throw new UserError("Sotilgan e'lonni tahrirlab bo'lmaydi")
    const changed = changedCoreFields(before, cols)
    const backToModeration = before.status === 'active' && changed.length > 0
    const status = backToModeration ? 'pending' : before.status
    await tx
      .update(schema.properties)
      .set({ ...cols, status, moderationNote: backToModeration ? null : before.moderationNote })
      .where(eq(schema.properties.id, before.id))
    if (cols.price !== before.price) await tx.insert(schema.priceHistory).values({ propertyId: before.id, price: cols.price })
    await audit(
      {
        actorId: user.id,
        action: 'property.update',
        entityType: 'property',
        entityId: before.id,
        metadata: { changed, ...(cols.price !== before.price ? { priceFrom: before.price, priceTo: cols.price } : {}), ...(backToModeration ? { status: 'pending' } : {}) },
      },
      tx,
    )
    if (backToModeration) await notifyModerators(tx, before.id, cols.title)
    return { id: before.id, status, sentToModeration: backToModeration }
  })
  revalidateCabinet(result.id)
  return result
})

/** draft / rejected / archived → pending. Enforces the plan's listing limit and notifies moderators. */
export const submitListing = action(z.object({ id }), async ({ id: propertyId }) => {
  const { user } = await requireActiveCompany()
  await getDb().transaction(async (tx) => {
    const p = await lockOwnedProperty(tx, user.id, propertyId)
    if (!['draft', 'rejected', 'archived'].includes(p.status)) throw new UserError("Bu e'lonni moderatsiyaga yuborib bo'lmaydi")
    const valid = listingSchema.safeParse({
      ...p,
      discountUntil: p.discountUntil && p.discountUntil.getTime() > Date.now() ? p.discountUntil.toISOString().slice(0, 10) : undefined,
      discountPercent: p.discountUntil && p.discountUntil.getTime() > Date.now() ? p.discountPercent : undefined,
    })
    if (!valid.success) throw new UserError("E'lon ma'lumotlari to'liq emas. Tahrirlab, xatolarni tuzating")
    if (!p.organizationId) throw new UserError('Kompaniya topilmadi')
    // Lock the organization row so concurrent submits cannot both take the last plan slot.
    const [org] = await tx.select().from(schema.organizations).where(eq(schema.organizations.id, p.organizationId)).for('update').limit(1)
    if (!org || org.status !== 'active') throw new UserError("Kompaniya hali administrator tomonidan faollashtirilmagan")
    const plan = effectivePlan(org)
    if (!canOccupySlot(plan, await occupiedSlots(tx, org.id, p.id))) {
      throw new UserError(`"${plan === 'pro' ? 'Pro' : 'Standart'}" tarifida ko'pi bilan ${PLANS[plan].maxListings} ta faol e'lon bo'lishi mumkin. Tarifni Pro ga o'zgartiring yoki eski e'lonni arxivlang`)
    }
    await tx.update(schema.properties).set({ status: 'pending', moderationNote: null }).where(eq(schema.properties.id, p.id))
    await audit({ actorId: user.id, action: 'property.submit', entityType: 'property', entityId: p.id, metadata: { from: p.status } }, tx)
    await notifyModerators(tx, p.id, p.title)
  })
  revalidateCabinet(propertyId)
})

/** Archive (any open listing) or mark sold (active only). */
export const setListingStatus = action(z.object({ id, status: z.enum(['archived', 'sold']) }), async ({ id: propertyId, status }) => {
  const { user } = await requireActiveCompany()
  await getDb().transaction(async (tx) => {
    const p = await lockOwnedProperty(tx, user.id, propertyId)
    const allowed = status === 'sold' ? p.status === 'active' : ['draft', 'pending', 'active', 'rejected'].includes(p.status)
    if (!allowed) throw new UserError("Bu holatdagi e'lon uchun amal bajarilmaydi")
    await tx.update(schema.properties).set({ status }).where(eq(schema.properties.id, p.id))
    await audit({ actorId: user.id, action: `property.${status === 'sold' ? 'mark_sold' : 'archive'}`, entityType: 'property', entityId: p.id, metadata: { from: p.status } }, tx)
  })
  revalidateCabinet(propertyId)
})

/** Deletes a draft together with its stored media files. */
export const deleteDraft = action(z.object({ id }), async ({ id: propertyId }) => {
  const { user } = await requireActiveCompany()
  const keys = await getDb().transaction(async (tx) => {
    const p = await lockOwnedProperty(tx, user.id, propertyId)
    if (p.status !== 'draft') throw new UserError("Faqat qoralamani o'chirish mumkin")
    const media = await tx.select({ key: schema.propertyMedia.storageKey }).from(schema.propertyMedia).where(eq(schema.propertyMedia.propertyId, p.id))
    await tx.delete(schema.properties).where(and(eq(schema.properties.id, p.id), eq(schema.properties.status, 'draft')))
    await audit({ actorId: user.id, action: 'property.delete', entityType: 'property', entityId: p.id, metadata: { title: p.title } }, tx)
    return media.map((m) => m.key)
  })
  await Promise.allSettled(keys.map((k) => deleteObject(k)))
  revalidateCabinet()
})

// ---------------------------------------------------------------- media

async function lockOwnedMedia(tx: Tx, userId: string, mediaId: string) {
  const [row] = await tx
    .select({ media: schema.propertyMedia, status: schema.properties.status })
    .from(schema.propertyMedia)
    .innerJoin(schema.properties, eq(schema.properties.id, schema.propertyMedia.propertyId))
    .where(and(eq(schema.propertyMedia.id, mediaId), eq(schema.properties.ownerId, userId)))
    .for('update')
    .limit(1)
  if (!row) throw new UserError('Fayl topilmadi')
  if (row.status === 'sold' || row.status === 'archived') throw new UserError("Yopilgan e'lon medialarini o'zgartirib bo'lmaydi")
  return row.media
}

/** Move a media item up/down or make it the cover (first); sortOrder is renumbered 0..n-1. */
export const reorderMedia = action(z.object({ mediaId: id, op: z.enum(['up', 'down', 'cover']) }), async ({ mediaId, op }) => {
  const { user } = await requireActiveCompany()
  const propertyId = await getDb().transaction(async (tx) => {
    const media = await lockOwnedMedia(tx, user.id, mediaId)
    await lockOwnedProperty(tx, user.id, media.propertyId)
    const rows = await tx
      .select({ id: schema.propertyMedia.id })
      .from(schema.propertyMedia)
      .where(eq(schema.propertyMedia.propertyId, media.propertyId))
      .orderBy(asc(schema.propertyMedia.sortOrder), asc(schema.propertyMedia.createdAt))
    const ids = rows.map((r) => r.id)
    const next = op === 'cover' ? makeCover(ids, mediaId) : moveItem(ids, mediaId, op)
    for (const [i, mid] of next.entries()) {
      await tx.update(schema.propertyMedia).set({ sortOrder: i }).where(eq(schema.propertyMedia.id, mid))
    }
    return media.propertyId
  })
  revalidateCabinet(propertyId)
})

export const deleteMedia = action(z.object({ mediaId: id }), async ({ mediaId }) => {
  const { user } = await requireActiveCompany()
  const media = await getDb().transaction(async (tx) => {
    const m = await lockOwnedMedia(tx, user.id, mediaId)
    await tx.delete(schema.propertyMedia).where(eq(schema.propertyMedia.id, m.id))
    await audit({ actorId: user.id, action: 'property.media_delete', entityType: 'property', entityId: m.propertyId, metadata: { mediaId: m.id, kind: m.kind } }, tx)
    return m
  })
  await deleteObject(media.storageKey).catch((err: unknown) => console.error('[company] media object delete failed', err))
  revalidateCabinet(media.propertyId)
})

export const saveAnnotations = action(z.object({ mediaId: id, annotations: annotationsSchema }), async ({ mediaId, annotations }) => {
  const { user } = await requireActiveCompany()
  const propertyId = await getDb().transaction(async (tx) => {
    const m = await lockOwnedMedia(tx, user.id, mediaId)
    if (m.kind !== 'model3d') throw new UserError("Annotatsiya faqat 3D model uchun qo'shiladi")
    await tx.update(schema.propertyMedia).set({ annotations }).where(eq(schema.propertyMedia.id, m.id))
    await audit({ actorId: user.id, action: 'property.media_annotate', entityType: 'property', entityId: m.propertyId, metadata: { mediaId: m.id, count: annotations.length } }, tx)
    return m.propertyId
  })
  revalidateCabinet(propertyId)
})

// ---------------------------------------------------------------- subscription & premium

const provider = z.enum(['payme', 'click', 'uzum', 'manual'])

async function assertProvider(p: z.infer<typeof provider>): Promise<void> {
  if (!(await enabledProviders()).includes(p)) throw new UserError("Tanlangan to'lov usuli hozircha mavjud emas")
}

/**
 * Buy or extend the organization's subscription. Fulfillment only extends planUntil by 30 days,
 * so a plan switch is stored here — and only when no paid period is running (see decideSubscription).
 */
export const buySubscription = formAction(z.object({ plan: z.enum(PLAN_IDS), provider }), async ({ plan, provider: prov }) => {
  const { user, org: current } = await requireActiveCompany()
  await assertProvider(prov)
  const amount = await getDb().transaction(async (tx) => {
    const [org] = await tx.select().from(schema.organizations).where(eq(schema.organizations.id, current.id)).for('update').limit(1)
    if (!org) throw new UserError('Kompaniya topilmadi')
    const decision = decideSubscription(org, plan)
    if (!decision.ok) throw new UserError(`Joriy tarif ${formatDate(decision.until)} gacha faol. Boshqa tarifga shu muddat tugagach o'tish mumkin`)
    if (decision.setPlan) {
      await tx.update(schema.organizations).set({ plan }).where(eq(schema.organizations.id, org.id))
      // An older checkout for the other plan must not be paid afterwards and extend the wrong plan.
      await tx
        .update(schema.payments)
        .set({ status: 'failed' })
        .where(and(eq(schema.payments.purpose, 'subscription'), eq(schema.payments.referenceId, org.id), eq(schema.payments.status, 'pending')))
      await audit({ actorId: user.id, action: 'organization.plan_change', entityType: 'organization', entityId: org.id, metadata: { from: org.plan, to: plan } }, tx)
    }
    return decision.amount
  })
  const { payment, checkoutUrl } = await createPayment({ userId: user.id, purpose: 'subscription', referenceId: current.id, amount, provider: prov, returnPath: '/kompaniya/tarif' })
  await audit({ actorId: user.id, action: 'payment.create', entityType: 'payment', entityId: payment.id, metadata: { purpose: 'subscription', plan, amount } })
  redirect(checkoutUrl)
})

/** 30 days of premium placement (home page / top of catalog) for one active listing. */
export const buyPremium = formAction(z.object({ propertyId: id, provider }), async ({ propertyId, provider: prov }) => {
  const { user } = await requireActiveCompany()
  await assertProvider(prov)
  const [p] = await getDb()
    .select({ id: schema.properties.id, status: schema.properties.status })
    .from(schema.properties)
    .where(and(eq(schema.properties.id, propertyId), eq(schema.properties.ownerId, user.id)))
    .limit(1)
  if (!p) throw new UserError("E'lon topilmadi")
  if (p.status !== 'active') throw new UserError("Premium faqat faol e'lon uchun sotib olinadi")
  const amount = (await getSettings()).premiumListingMonthly
  if (amount <= 0) throw new UserError('Premium joylashtirish hozircha sotuvda emas')
  const { payment, checkoutUrl } = await createPayment({ userId: user.id, purpose: 'premium_listing', referenceId: p.id, amount, provider: prov, returnPath: '/kompaniya/tarif' })
  await audit({ actorId: user.id, action: 'payment.create', entityType: 'payment', entityId: payment.id, metadata: { purpose: 'premium_listing', propertyId: p.id, amount } })
  redirect(checkoutUrl)
})

