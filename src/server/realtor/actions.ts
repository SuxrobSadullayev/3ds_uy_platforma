'use server'

import { and, eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import { getDb, schema } from '@/lib/db'
import { notify } from '@/lib/services/notify'
import { rateLimit } from '@/lib/rate-limit'
import { parseTashkentLocal } from '@/lib/realtor/calendar'
import { email, moneyInput, numInput, uuid, uzPhone } from '@/lib/validation/common'

const { crmClients, crmInteractions, realtorAssignments, properties, users } = schema

const optionalText = (max: number) => z.string().trim().max(max).optional()

const clientSchema = z.object({
  id: uuid.optional(),
  fullName: z.string().trim().min(2, "Ism kamida 2 ta belgi").max(120),
  phone: uzPhone.optional(),
  email: email.optional(),
  interests: optionalText(1000),
  budget: moneyInput.optional(),
  status: z.enum(schema.crmClientStatus.enumValues).default('lead'),
})

export const saveClient = formAction(clientSchema, async (input) => {
  const user = await requireUser('realtor')
  const db = getDb()
  const values = {
    fullName: input.fullName,
    phone: input.phone ?? null,
    email: input.email ?? null,
    interests: input.interests ?? null,
    budget: input.budget ?? null,
    status: input.status,
  }
  let id = input.id
  if (id) {
    const [row] = await db
      .update(crmClients)
      .set(values)
      .where(and(eq(crmClients.id, id), eq(crmClients.realtorId, user.id)))
      .returning({ id: crmClients.id })
    if (!row) throw new UserError('Mijoz topilmadi')
  } else {
    const [row] = await db.insert(crmClients).values({ ...values, realtorId: user.id }).returning({ id: crmClients.id })
    id = row?.id
  }
  revalidatePath('/rieltor', 'layout')
  return { id: id ?? '' }
})

export const deleteClient = action(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireUser('realtor')
  const [row] = await getDb()
    .delete(crmClients)
    .where(and(eq(crmClients.id, id), eq(crmClients.realtorId, user.id)))
    .returning({ id: crmClients.id })
  if (!row) throw new UserError('Mijoz topilmadi')
  revalidatePath('/rieltor', 'layout')
})

const interactionSchema = z.object({
  clientId: uuid,
  kind: z.enum(schema.crmInteractionKind.enumValues),
  note: z.string().trim().min(1, "Izoh kiriting").max(2000),
  scheduledAt: z.string().transform((v, ctx) => {
    const d = parseTashkentLocal(v)
    if (!d) {
      ctx.addIssue({ code: 'custom', message: "Sana va vaqtni kiriting" })
      return z.NEVER
    }
    return d
  }),
})

export const addInteraction = formAction(interactionSchema, async (input) => {
  const user = await requireUser('realtor')
  const db = getDb()
  const [client] = await db
    .select({ id: crmClients.id })
    .from(crmClients)
    .where(and(eq(crmClients.id, input.clientId), eq(crmClients.realtorId, user.id)))
    .limit(1)
  if (!client) throw new UserError('Mijoz topilmadi')
  await db.transaction(async (tx) => {
    // A past date is logged history (done); a future date is a planned calendar event.
    await tx.insert(crmInteractions).values({
      clientId: client.id,
      realtorId: user.id,
      kind: input.kind,
      note: input.note,
      scheduledAt: input.scheduledAt,
      done: input.scheduledAt.getTime() <= Date.now(),
    })
    await tx.update(crmClients).set({ updatedAt: new Date() }).where(eq(crmClients.id, client.id))
  })
  revalidatePath('/rieltor', 'layout')
})

export const setInteractionDone = action(z.object({ id: uuid, done: z.boolean() }), async ({ id, done }) => {
  const user = await requireUser('realtor')
  const [row] = await getDb()
    .update(crmInteractions)
    .set({ done })
    .where(and(eq(crmInteractions.id, id), eq(crmInteractions.realtorId, user.id)))
    .returning({ id: crmInteractions.id })
  if (!row) throw new UserError('Yozuv topilmadi')
  revalidatePath('/rieltor', 'layout')
})

export const deleteInteraction = action(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireUser('realtor')
  const [row] = await getDb()
    .delete(crmInteractions)
    .where(and(eq(crmInteractions.id, id), eq(crmInteractions.realtorId, user.id)))
    .returning({ id: crmInteractions.id })
  if (!row) throw new UserError('Yozuv topilmadi')
  revalidatePath('/rieltor', 'layout')
})

/** Realtor asks the owner of an active listing to assign them; the owner then uses AssignRealtorForm. */
export const requestAssignment = action(z.object({ propertyId: uuid }), async ({ propertyId }) => {
  const user = await requireUser('realtor')
  if (!(await rateLimit(`realtor-assign-request:${user.id}`, 20, 24 * 3600))) {
    throw new UserError("Bugun juda ko'p so'rov yubordingiz. Ertaga qayta urinib ko'ring")
  }
  const db = getDb()
  const [property] = await db
    .select({ id: properties.id, ownerId: properties.ownerId, title: properties.title })
    .from(properties)
    .where(and(eq(properties.id, propertyId), eq(properties.status, 'active')))
    .limit(1)
  if (!property) throw new UserError("E'lon topilmadi yoki faol emas")
  if (property.ownerId === user.id) throw new UserError("O'z e'loningizga so'rov yubora olmaysiz")
  const [existing] = await db
    .select({ id: realtorAssignments.propertyId })
    .from(realtorAssignments)
    .where(and(eq(realtorAssignments.propertyId, propertyId), eq(realtorAssignments.realtorId, user.id)))
    .limit(1)
  if (existing) throw new UserError("Siz bu e'longa allaqachon biriktirilgansiz")
  await notify([property.ownerId], {
    kind: 'realtor.assignment_request',
    title: "Rieltor biriktirish so'rovi",
    body: `${user.fullName} (${user.email}) "${property.title}" e'loniga rieltor sifatida biriktirilishni so'radi.`,
    link: `/mulklar/${property.id}`,
    channels: ['email'],
  })
  await audit({ actorId: user.id, action: 'realtor.assignment_request', entityType: 'property', entityId: property.id })
})

const assignSchema = z.object({
  propertyId: uuid,
  realtorEmail: email,
  commissionPercent: numInput(0, 20),
})

/** Property owner (or super admin) assigns a realtor to a listing with a commission share. */
export const assignRealtor = formAction(assignSchema, async (input) => {
  const user = await requireUser()
  const db = getDb()
  const [property] = await db
    .select({ id: properties.id, ownerId: properties.ownerId, title: properties.title })
    .from(properties)
    .where(eq(properties.id, input.propertyId))
    .limit(1)
  if (!property || (property.ownerId !== user.id && user.role !== 'super_admin')) throw new UserError('Mulk topilmadi')
  const [realtor] = await db
    .select({ id: users.id, fullName: users.fullName })
    .from(users)
    .where(and(sql`lower(${users.email}) = ${input.realtorEmail}`, eq(users.role, 'realtor'), eq(users.status, 'active')))
    .limit(1)
  if (!realtor) throw new UserError('Bu email bilan faol rieltor topilmadi')
  await db.transaction(async (tx) => {
    await tx
      .insert(realtorAssignments)
      .values({ realtorId: realtor.id, propertyId: property.id, commissionPercent: input.commissionPercent })
      .onConflictDoUpdate({
        target: [realtorAssignments.realtorId, realtorAssignments.propertyId],
        set: { commissionPercent: input.commissionPercent },
      })
    await audit(
      { actorId: user.id, action: 'realtor.assign', entityType: 'property', entityId: property.id, metadata: { realtorId: realtor.id, commissionPercent: input.commissionPercent } },
      tx,
    )
    await notify(
      [realtor.id],
      { kind: 'realtor.assigned', title: "Siz e'longa biriktirildingiz", body: `"${property.title}" — komissiya ${input.commissionPercent}%`, link: '/rieltor/elonlar', channels: ['email'] },
      tx,
    )
  })
  revalidatePath('/rieltor', 'layout')
  return { realtorName: realtor.fullName }
})

export const unassignRealtor = action(z.object({ propertyId: uuid, realtorId: uuid }), async (input) => {
  const user = await requireUser()
  const db = getDb()
  const [property] = await db.select({ ownerId: properties.ownerId }).from(properties).where(eq(properties.id, input.propertyId)).limit(1)
  // The realtor may also leave a listing themselves.
  const allowed = property && (property.ownerId === user.id || user.role === 'super_admin' || user.id === input.realtorId)
  if (!allowed) throw new UserError('Mulk topilmadi')
  await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(realtorAssignments)
      .where(and(eq(realtorAssignments.propertyId, input.propertyId), eq(realtorAssignments.realtorId, input.realtorId)))
      .returning({ id: realtorAssignments.propertyId })
    if (!row) throw new UserError('Biriktirish topilmadi')
    await audit({ actorId: user.id, action: 'realtor.unassign', entityType: 'property', entityId: input.propertyId, metadata: { realtorId: input.realtorId } }, tx)
  })
  revalidatePath('/rieltor', 'layout')
})
