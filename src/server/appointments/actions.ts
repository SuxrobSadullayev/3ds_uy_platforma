'use server'

import { and, eq, gt, inArray, lt, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { action, formAction, UserError, type ActionResult } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import { ROLE_HOME } from '@/lib/auth/roles'
import { APPOINTMENT_GAP_MIN, canHostTransition, validateSlot, type SlotError } from '@/lib/catalog/appointments'
import { getDb, schema } from '@/lib/db'
import { formatDateTime } from '@/lib/format'
import { rateLimit } from '@/lib/rate-limit'
import { notify } from '@/lib/services/notify'

const a = schema.appointments

const SLOT_ERRORS: Record<SlotError, string> = {
  invalid: "Sana yoki vaqt noto'g'ri",
  past: "O'tgan vaqtni tanlab bo'lmaydi",
  too_far: "Uchrashuvni 60 kundan uzoq muddatga belgilab bo'lmaydi",
  outside_hours: "Uchrashuv vaqti 09:00–20:00 oralig'ida (har 30 daqiqada) bo'lsin",
}

/** Buyer (any signed-in user except the owner) asks the listing owner for a viewing. */
export const requestAppointment = formAction(
  z.object({
    propertyId: z.string().uuid(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Sanani tanlang'),
    time: z.string().regex(/^\d{2}:\d{2}$/, 'Vaqtni tanlang'),
    note: z.string().trim().max(500, 'Izoh 500 belgidan oshmasin').optional(),
  }),
  async ({ propertyId, date, time, note }) => {
    const user = await requireUser()
    if (!(await rateLimit(`appt:${user.id}`, 10, 3600))) throw new UserError("Juda ko'p so'rov. Birozdan so'ng urinib ko'ring")
    const slot = validateSlot(date, time)
    if (!slot.ok) throw new UserError(SLOT_ERRORS[slot.error])
    const at = slot.at

    const db = getDb()
    const [prop] = await db
      .select({ ownerId: schema.properties.ownerId, status: schema.properties.status, title: schema.properties.title, ownerRole: schema.users.role })
      .from(schema.properties)
      .innerJoin(schema.users, eq(schema.users.id, schema.properties.ownerId))
      .where(eq(schema.properties.id, propertyId))
      .limit(1)
    if (!prop || prop.status !== 'active') throw new UserError("E'lon topilmadi yoki faol emas")
    if (prop.ownerId === user.id) throw new UserError("O'z e'loningizga uchrashuv belgilay olmaysiz")

    const id = await db.transaction(async (tx) => {
      // serialize bookings per host so two requests cannot take the same slot
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`appt-host:${prop.ownerId}`}))`)
      const gapMs = APPOINTMENT_GAP_MIN * 60_000
      const clash = await tx
        .select({ id: a.id })
        .from(a)
        .where(
          and(
            eq(a.hostId, prop.ownerId),
            inArray(a.status, ['requested', 'confirmed']),
            gt(a.scheduledAt, new Date(at.getTime() - gapMs)),
            lt(a.scheduledAt, new Date(at.getTime() + gapMs)),
          ),
        )
        .limit(1)
      if (clash.length > 0) throw new UserError("Bu vaqt band. Boshqa vaqtni tanlang")
      const pending = await tx
        .select({ id: a.id })
        .from(a)
        .where(and(eq(a.propertyId, propertyId), eq(a.requesterId, user.id), eq(a.status, 'requested'), gt(a.scheduledAt, new Date())))
        .limit(1)
      if (pending.length > 0) throw new UserError("Bu e'lon bo'yicha javob kutilayotgan so'rovingiz bor")

      const [row] = await tx
        .insert(a)
        .values({ propertyId, requesterId: user.id, hostId: prop.ownerId, scheduledAt: at, note: note ?? null })
        .returning({ id: a.id })
      if (!row) throw new Error('appointment insert returned no row')
      await tx.insert(schema.propertyEvents).values({ userId: user.id, propertyId, kind: 'appointment' })
      await notify(
        [prop.ownerId],
        {
          kind: 'appointment',
          title: "Ko'rish uchun uchrashuv so'rovi",
          body: `${user.fullName}: «${prop.title}», ${formatDateTime(at)}`,
          link: ROLE_HOME[prop.ownerRole],
          channels: ['sms', 'email'],
        },
        tx,
      )
      await audit({ actorId: user.id, action: 'appointment.request', entityType: 'appointment', entityId: row.id, metadata: { propertyId } }, tx)
      return row.id
    })
    revalidatePath(`/mulklar/${propertyId}`)
    return { id, scheduledAt: at.toISOString() }
  },
)

const STATUS_TEXT = { confirmed: 'tasdiqlandi', cancelled: 'bekor qilindi', completed: 'yakunlandi' } as const

const respond = action(
  z.object({ id: z.string().uuid(), status: z.enum(['confirmed', 'cancelled', 'completed']) }),
  async ({ id, status }) => {
    const user = await requireUser()
    await getDb().transaction(async (tx) => {
      const [row] = await tx
        .select({ appt: a, title: schema.properties.title })
        .from(a)
        .innerJoin(schema.properties, eq(schema.properties.id, a.propertyId))
        .where(eq(a.id, id))
        .for('update', { of: a })
        .limit(1)
      if (!row || (row.appt.hostId !== user.id && user.role !== 'super_admin')) throw new UserError('Uchrashuv topilmadi')
      if (!canHostTransition(row.appt.status, status, row.appt.scheduledAt)) throw new UserError("Uchrashuv holatini bunday o'zgartirib bo'lmaydi")
      await tx.update(a).set({ status }).where(eq(a.id, id))
      await notify(
        [row.appt.requesterId],
        {
          kind: 'appointment',
          title: `Uchrashuv ${STATUS_TEXT[status]}`,
          body: `«${row.title}», ${formatDateTime(row.appt.scheduledAt)}`,
          link: `/mulklar/${row.appt.propertyId}`,
          channels: status === 'confirmed' || status === 'cancelled' ? ['sms', 'email'] : undefined,
        },
        tx,
      )
      await audit({ actorId: user.id, action: `appointment.${status}`, entityType: 'appointment', entityId: id }, tx)
    })
    return { status }
  },
)

/** Host (listing owner) confirms, cancels or completes a viewing. Confirmation is sent by SMS/email. */
export async function respondAppointment(
  id: string,
  status: 'confirmed' | 'cancelled' | 'completed',
): Promise<ActionResult<{ status: 'confirmed' | 'cancelled' | 'completed' }>> {
  return respond({ id, status })
}

const cancel = action(z.object({ id: z.string().uuid() }), async ({ id }) => {
  const user = await requireUser()
  await getDb().transaction(async (tx) => {
    const [row] = await tx
      .select({ appt: a, title: schema.properties.title })
      .from(a)
      .innerJoin(schema.properties, eq(schema.properties.id, a.propertyId))
      .where(eq(a.id, id))
      .for('update', { of: a })
      .limit(1)
    if (!row || row.appt.requesterId !== user.id) throw new UserError('Uchrashuv topilmadi')
    if (row.appt.status !== 'requested' && row.appt.status !== 'confirmed') throw new UserError("Bu uchrashuvni bekor qilib bo'lmaydi")
    if (row.appt.scheduledAt.getTime() <= Date.now()) throw new UserError("O'tib ketgan uchrashuvni bekor qilib bo'lmaydi")
    await tx.update(a).set({ status: 'cancelled' }).where(eq(a.id, id))
    await notify(
      [row.appt.hostId],
      {
        kind: 'appointment',
        title: 'Uchrashuv bekor qilindi',
        body: `${user.fullName}: «${row.title}», ${formatDateTime(row.appt.scheduledAt)}`,
        link: `/mulklar/${row.appt.propertyId}`,
        channels: row.appt.status === 'confirmed' ? ['sms', 'email'] : undefined,
      },
      tx,
    )
    await audit({ actorId: user.id, action: 'appointment.cancel', entityType: 'appointment', entityId: id }, tx)
  })
  return { status: 'cancelled' as const }
})

/** Requester cancels their own upcoming viewing. */
export async function cancelAppointment(id: string): Promise<ActionResult<{ status: 'cancelled' }>> {
  return cancel({ id })
}
