'use server'

import { reverseRefundedPayment } from '@/server/payments/reverse'
import { randomInt } from 'node:crypto'
import { and, eq, gt, ne, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { dateSpan } from '@/lib/admin/period'
import { tempPassword } from '@/lib/admin/shape'
import { audit } from '@/lib/audit'
import { hashPassword } from '@/lib/auth/password'
import { requireUser } from '@/lib/auth/rbac'
import { ROLE_HOME, safeNext } from '@/lib/auth/roles'
import { destroyAllSessions } from '@/lib/auth/session'
import { decrypt, randomToken } from '@/lib/crypto'
import { getDb, schema, type Tx } from '@/lib/db'
import { formatMoney } from '@/lib/format'
import type { Role } from '@/lib/db/schema'
import { rateLimit } from '@/lib/rate-limit'
import { notify } from '@/lib/services/notify'
import { getSettings, saveSettings } from '@/lib/services/settings'
import { checkbox, email, moneyInput, numInput, uuid, uzPhone } from '@/lib/validation/common'
import { audienceWhere, countAudience } from './queries'

const { users, organizations, properties, priceHistory, kycSubmissions, payments } = schema

const requireAdmin = () => requireUser('super_admin')
const role = z.enum(schema.userRole.enumValues)
const note = z.string().trim().min(3, 'Izoh kamida 3 ta belgidan iborat bo\'lsin').max(1000)

async function lockUser(tx: Tx, id: string) {
  const [u] = await tx
    .select({ id: users.id, role: users.role, status: users.status, email: users.email })
    .from(users)
    .where(eq(users.id, id))
    .for('update')
    .limit(1)
  if (!u) throw new UserError('Foydalanuvchi topilmadi')
  return u
}

/** Refuses when `userId` is the last active super admin (rows locked so two admins cannot race). */
async function assertNotLastSuperAdmin(tx: Tx, userId: string): Promise<void> {
  const admins = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, 'super_admin'), eq(users.status, 'active')))
    .for('update')
  if (!admins.some((a) => a.id !== userId)) throw new UserError("Oxirgi faol super adminni o'zgartirib bo'lmaydi")
}

// ------------------------------------------------------------------ users

const userIdInput = z.object({ userId: uuid })

export const blockUser = formAction(userIdInput, async ({ userId }) => {
  const admin = await requireAdmin()
  if (userId === admin.id) throw new UserError("O'z hisobingizni bloklay olmaysiz")
  await getDb().transaction(async (tx) => {
    const u = await lockUser(tx, userId)
    if (u.status === 'blocked') throw new UserError('Foydalanuvchi allaqachon bloklangan')
    if (u.role === 'super_admin') await assertNotLastSuperAdmin(tx, userId)
    await tx.update(users).set({ status: 'blocked' }).where(eq(users.id, userId))
    await audit({ actorId: admin.id, action: 'admin.user.block', entityType: 'user', entityId: userId }, tx)
  })
  await destroyAllSessions(userId)
  revalidatePath('/admin/foydalanuvchilar', 'layout')
})

export const unblockUser = formAction(userIdInput, async ({ userId }) => {
  const admin = await requireAdmin()
  await getDb().transaction(async (tx) => {
    const u = await lockUser(tx, userId)
    if (u.status === 'active') throw new UserError('Foydalanuvchi bloklanmagan')
    await tx.update(users).set({ status: 'active' }).where(eq(users.id, userId))
    await audit({ actorId: admin.id, action: 'admin.user.unblock', entityType: 'user', entityId: userId }, tx)
    await notify([userId], { kind: 'account', title: 'Hisobingiz tiklandi', body: 'Hisobingiz administrator tomonidan blokdan chiqarildi.', link: '/kirish' }, tx)
  })
  revalidatePath('/admin/foydalanuvchilar', 'layout')
})

export const changeUserRole = formAction(z.object({ userId: uuid, role }), async (input) => {
  const admin = await requireAdmin()
  if (input.userId === admin.id) throw new UserError("O'z rolingizni o'zgartira olmaysiz")
  await getDb().transaction(async (tx) => {
    const u = await lockUser(tx, input.userId)
    if (u.role === input.role) throw new UserError('Foydalanuvchida allaqachon shu rol')
    if (u.role === 'super_admin') await assertNotLastSuperAdmin(tx, input.userId)
    await tx.update(users).set({ role: input.role }).where(eq(users.id, input.userId))
    await audit(
      { actorId: admin.id, action: 'admin.user.role', entityType: 'user', entityId: input.userId, metadata: { from: u.role, to: input.role } },
      tx,
    )
    await notify(
      [input.userId],
      { kind: 'account', title: "Rolingiz o'zgartirildi", body: 'Administrator hisobingiz rolini yangiladi.', link: ROLE_HOME[input.role] },
      tx,
    )
  })
  revalidatePath('/admin/foydalanuvchilar', 'layout')
})

export const resetTwoFactor = formAction(userIdInput, async ({ userId }) => {
  const admin = await requireAdmin()
  await getDb().transaction(async (tx) => {
    await lockUser(tx, userId)
    await tx.update(users).set({ totpEnabled: false, totpSecretEnc: null }).where(eq(users.id, userId))
    await audit({ actorId: admin.id, action: 'admin.user.reset_2fa', entityType: 'user', entityId: userId }, tx)
    await notify(
      [userId],
      {
        kind: 'security',
        title: "Ikki bosqichli himoya o'chirildi",
        body: "Administrator hisobingiz 2FA sozlamasini tikladi. Profil sozlamalarida uni qayta yoqing.",
        link: '/profil',
        channels: ['email'],
      },
      tx,
    )
  })
  revalidatePath(`/admin/foydalanuvchilar/${userId}`)
})

const STAFF_ROLES = ['super_admin', 'state_operator'] as const satisfies readonly Role[]

export const createStaffUser = formAction(
  z.object({
    fullName: z.string().trim().min(3, "Ism kamida 3 ta belgidan iborat bo'lsin").max(120),
    email,
    phone: uzPhone.optional(),
    role: z.enum(STAFF_ROLES),
  }),
  async (input) => {
    const admin = await requireAdmin()
    const password = tempPassword((n) => randomInt(n))
    const passwordHash = await hashPassword(password)
    const userId = await getDb().transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: users.id })
        .from(users)
        .where(input.phone ? sql`lower(${users.email}) = ${input.email} or ${users.phone} = ${input.phone}` : sql`lower(${users.email}) = ${input.email}`)
        .limit(1)
      if (existing) throw new UserError('Bu email yoki telefon bilan foydalanuvchi mavjud')
      const [u] = await tx
        .insert(users)
        .values({
          fullName: input.fullName,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash,
          role: input.role,
          referralCode: randomToken(8).replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase().padEnd(8, 'X'),
        })
        .returning({ id: users.id })
      if (!u) throw new Error('staff insert returned nothing')
      await audit(
        { actorId: admin.id, action: 'admin.user.create', entityType: 'user', entityId: u.id, metadata: { role: input.role, email: input.email } },
        tx,
      )
      return u.id
    })
    revalidatePath('/admin/foydalanuvchilar')
    return { userId, email: input.email, password }
  },
)

// ------------------------------------------------------------------ organizations

const orgIdInput = z.object({ orgId: uuid })

async function lockOrg(tx: Tx, id: string) {
  const [o] = await tx.select().from(organizations).where(eq(organizations.id, id)).for('update').limit(1)
  if (!o) throw new UserError('Tashkilot topilmadi')
  return o
}

async function orgMemberIds(tx: Tx, orgId: string): Promise<string[]> {
  const rows = await tx.select({ id: users.id }).from(users).where(eq(users.organizationId, orgId))
  return rows.map((r) => r.id)
}

export const activateOrganization = formAction(orgIdInput, async ({ orgId }) => {
  const admin = await requireAdmin()
  await getDb().transaction(async (tx) => {
    const o = await lockOrg(tx, orgId)
    if (o.status === 'active') throw new UserError('Tashkilot allaqachon faol')
    await tx
      .update(organizations)
      .set({ status: 'active', contractSignedAt: o.contractSignedAt ?? new Date() })
      .where(eq(organizations.id, orgId))
    await audit({ actorId: admin.id, action: 'admin.org.activate', entityType: 'organization', entityId: orgId, metadata: { from: o.status } }, tx)
    await notify(
      await orgMemberIds(tx, orgId),
      {
        kind: 'organization',
        title: 'Kabinetingiz faollashtirildi',
        body: `"${o.name}" bilan shartnoma rasmiylashtirildi. Endi platformaning barcha imkoniyatlaridan foydalanishingiz mumkin.`,
        link: o.type === 'bank' ? ROLE_HOME.bank : ROLE_HOME.company,
        channels: ['sms', 'email'],
      },
      tx,
    )
  })
  revalidatePath('/admin/tashkilotlar')
})

export const blockOrganization = formAction(orgIdInput, async ({ orgId }) => {
  const admin = await requireAdmin()
  await getDb().transaction(async (tx) => {
    const o = await lockOrg(tx, orgId)
    if (o.status === 'blocked') throw new UserError('Tashkilot allaqachon bloklangan')
    await tx.update(organizations).set({ status: 'blocked' }).where(eq(organizations.id, orgId))
    await audit({ actorId: admin.id, action: 'admin.org.block', entityType: 'organization', entityId: orgId, metadata: { from: o.status } }, tx)
    await notify(
      await orgMemberIds(tx, orgId),
      {
        kind: 'organization',
        title: 'Kabinetingiz bloklandi',
        body: `"${o.name}" kabineti administrator tomonidan bloklandi. Batafsil ma'lumot uchun qo'llab-quvvatlash xizmatiga murojaat qiling.`,
        channels: ['sms', 'email'],
      },
      tx,
    )
  })
  revalidatePath('/admin/tashkilotlar')
})

export const setOrganizationPlan = formAction(
  z.object({
    orgId: uuid,
    plan: z.enum(schema.subscriptionPlan.enumValues),
    planUntil: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Sana noto'g'ri")
      .optional(),
  }),
  async (input) => {
    const admin = await requireAdmin()
    // planUntil is inclusive: the plan is valid through the end of that Tashkent day.
    const until = input.planUntil ? dateSpan(undefined, input.planUntil).end : null
    if (input.planUntil && !until) throw new UserError("Sana noto'g'ri")
    await getDb().transaction(async (tx) => {
      const o = await lockOrg(tx, input.orgId)
      await tx.update(organizations).set({ plan: input.plan, planUntil: until }).where(eq(organizations.id, input.orgId))
      await audit(
        {
          actorId: admin.id,
          action: 'admin.org.plan',
          entityType: 'organization',
          entityId: input.orgId,
          metadata: { from: { plan: o.plan, planUntil: o.planUntil }, to: { plan: input.plan, planUntil: until } },
        },
        tx,
      )
    })
    revalidatePath('/admin/tashkilotlar')
  },
)

// ------------------------------------------------------------------ moderation

async function lockProperty(tx: Tx, id: string, status: 'pending' | 'active') {
  const [p] = await tx
    .select({ id: properties.id, title: properties.title, price: properties.price, ownerId: properties.ownerId, status: properties.status, ownerRole: users.role })
    .from(properties)
    .innerJoin(users, eq(properties.ownerId, users.id))
    .where(eq(properties.id, id))
    .for('update', { of: properties })
    .limit(1)
  if (!p) throw new UserError("E'lon topilmadi")
  if (p.status !== status) throw new UserError("E'lon holati o'zgargan. Sahifani yangilang")
  return p
}

function revalidateListings(): void {
  revalidatePath('/admin/moderatsiya')
  revalidatePath('/mulklar')
  revalidatePath('/')
}

export const approveProperty = formAction(z.object({ propertyId: uuid }), async ({ propertyId }) => {
  const admin = await requireAdmin()
  await getDb().transaction(async (tx) => {
    const p = await lockProperty(tx, propertyId, 'pending')
    await tx.update(properties).set({ status: 'active', publishedAt: new Date(), moderationNote: null }).where(eq(properties.id, propertyId))
    await tx.insert(priceHistory).values({ propertyId, price: p.price })
    await audit({ actorId: admin.id, action: 'property.approve', entityType: 'property', entityId: propertyId }, tx)
    await notify(
      [p.ownerId],
      { kind: 'moderation', title: "E'loningiz tasdiqlandi", body: `"${p.title}" e'loni moderatsiyadan o'tdi va katalogda nashr etildi.`, link: ROLE_HOME[p.ownerRole], channels: ['email'] },
      tx,
    )
  })
  revalidateListings()
})

export const rejectProperty = formAction(z.object({ propertyId: uuid, note }), async (input) => {
  const admin = await requireAdmin()
  await getDb().transaction(async (tx) => {
    const p = await lockProperty(tx, input.propertyId, 'pending')
    await tx.update(properties).set({ status: 'rejected', moderationNote: input.note }).where(eq(properties.id, input.propertyId))
    await audit({ actorId: admin.id, action: 'property.reject', entityType: 'property', entityId: input.propertyId, metadata: { note: input.note } }, tx)
    await notify(
      [p.ownerId],
      { kind: 'moderation', title: "E'loningiz rad etildi", body: `"${p.title}": ${input.note}`, link: ROLE_HOME[p.ownerRole], channels: ['email'] },
      tx,
    )
  })
  revalidateListings()
})

export const unpublishProperty = formAction(
  z.object({ propertyId: uuid, note: z.string().trim().max(1000).optional() }),
  async (input) => {
    const admin = await requireAdmin()
    await getDb().transaction(async (tx) => {
      const p = await lockProperty(tx, input.propertyId, 'active')
      await tx.update(properties).set({ status: 'archived', moderationNote: input.note ?? null }).where(eq(properties.id, input.propertyId))
      await audit(
        { actorId: admin.id, action: 'property.unpublish', entityType: 'property', entityId: input.propertyId, metadata: { note: input.note ?? null } },
        tx,
      )
      await notify(
        [p.ownerId],
        {
          kind: 'moderation',
          title: "E'loningiz nashrdan olindi",
          body: input.note ? `"${p.title}": ${input.note}` : `"${p.title}" e'loni administrator tomonidan arxivlandi.`,
          link: ROLE_HOME[p.ownerRole],
          channels: ['email'],
        },
        tx,
      )
    })
    revalidateListings()
  },
)

// ------------------------------------------------------------------ KYC

async function lockPendingKyc(tx: Tx, id: string) {
  const [k] = await tx.select().from(kycSubmissions).where(eq(kycSubmissions.id, id)).for('update').limit(1)
  if (!k) throw new UserError('Ariza topilmadi')
  if (k.status !== 'pending') throw new UserError("Ariza allaqachon ko'rib chiqilgan")
  return k
}

export const approveKyc = formAction(z.object({ submissionId: uuid }), async ({ submissionId }) => {
  const admin = await requireAdmin()
  await getDb().transaction(async (tx) => {
    const k = await lockPendingKyc(tx, submissionId)
    await tx
      .update(kycSubmissions)
      .set({ status: 'verified', reviewedById: admin.id, reviewedAt: new Date(), note: null })
      .where(eq(kycSubmissions.id, submissionId))
    await tx.update(users).set({ kycStatus: 'verified' }).where(eq(users.id, k.userId))
    await audit({ actorId: admin.id, action: 'kyc.approve', entityType: 'kyc_submission', entityId: submissionId, metadata: { userId: k.userId } }, tx)
    await notify(
      [k.userId],
      { kind: 'kyc', title: 'Shaxsingiz tasdiqlandi', body: 'KYC tekshiruvi muvaffaqiyatli yakunlandi. Endi auktsion va bitimlarda qatnasha olasiz.', link: '/profil', channels: ['email'] },
      tx,
    )
  })
  revalidatePath('/admin/kyc')
})

export const rejectKyc = formAction(z.object({ submissionId: uuid, note }), async (input) => {
  const admin = await requireAdmin()
  await getDb().transaction(async (tx) => {
    const k = await lockPendingKyc(tx, input.submissionId)
    await tx
      .update(kycSubmissions)
      .set({ status: 'rejected', reviewedById: admin.id, reviewedAt: new Date(), note: input.note })
      .where(eq(kycSubmissions.id, input.submissionId))
    // An earlier verified submission stays authoritative.
    await tx.update(users).set({ kycStatus: 'rejected' }).where(and(eq(users.id, k.userId), ne(users.kycStatus, 'verified')))
    await audit(
      { actorId: admin.id, action: 'kyc.reject', entityType: 'kyc_submission', entityId: input.submissionId, metadata: { userId: k.userId, note: input.note } },
      tx,
    )
    await notify(
      [k.userId],
      { kind: 'kyc', title: 'KYC arizangiz rad etildi', body: `Sabab: ${input.note}. Hujjatni qayta yuboring.`, link: '/profil', channels: ['email'] },
      tx,
    )
  })
  revalidatePath('/admin/kyc')
})

/** Decrypts a KYC document number for display; every reveal is audit-logged. */
export const revealKycNumber = action(z.object({ submissionId: uuid }), async ({ submissionId }) => {
  const admin = await requireAdmin()
  if (!(await rateLimit(`kyc-reveal:${admin.id}`, 120, 3600))) throw new UserError("Juda ko'p so'rov. Birozdan so'ng urinib ko'ring")
  const [k] = await getDb()
    .select({ enc: kycSubmissions.documentNumberEnc, userId: kycSubmissions.userId })
    .from(kycSubmissions)
    .where(eq(kycSubmissions.id, submissionId))
    .limit(1)
  if (!k) throw new UserError('Ariza topilmadi')
  const number = decrypt(k.enc)
  await audit({ actorId: admin.id, action: 'kyc.reveal_document', entityType: 'kyc_submission', entityId: submissionId, metadata: { userId: k.userId } })
  return { number }
})

// ------------------------------------------------------------------ payments

export const refundPayment = formAction(z.object({ paymentId: uuid, note }), async (input) => {
  const admin = await requireAdmin()
  await getDb().transaction(async (tx) => {
    const [p] = await tx.select().from(payments).where(eq(payments.id, input.paymentId)).for('update').limit(1)
    if (!p) throw new UserError("To'lov topilmadi")
    if (p.status !== 'paid') throw new UserError("Faqat to'langan to'lovni qaytarilgan deb belgilash mumkin")
    if (!(await reverseRefundedPayment(tx, p, 'Administrator'))) {
      throw new UserError("Bu to'lovning oqibatini avtomatik bekor qilib bo'lmaydi (bitim imzolangan, garov g'olibniki yoki ulushlar sotilgan)")
    }
    await tx.update(payments).set({ status: 'refunded' }).where(eq(payments.id, p.id))
    await audit(
      { actorId: admin.id, action: 'payment.refund', entityType: 'payment', entityId: p.id, metadata: { amount: p.amount, purpose: p.purpose, provider: p.provider, note: input.note } },
      tx,
    )
    await notify([p.userId], { kind: 'payment', title: "To'lov qaytarildi", body: `${formatMoney(p.amount)} to'lovingiz qaytarildi. ${input.note}`, channels: ['email'] }, tx)
  })
  revalidatePath('/admin/tranzaksiyalar', 'layout')
})

// ------------------------------------------------------------------ settings

const PROVIDERS = schema.paymentProvider.enumValues

export const updateSettings = formAction(
  z.object({
    commissionPercent: numInput(0, 10),
    realtorCommissionPercent: numInput(0, 10),
    auctionParticipationFee: moneyInput,
    premiumListingMonthly: moneyInput,
    paymentProviders: z.preprocess((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]), z.array(z.enum(PROVIDERS)).max(PROVIDERS.length)),
  }),
  async (input) => {
    const admin = await requireAdmin()
    const before = await getSettings()
    const value = { ...input, paymentProviders: [...new Set(input.paymentProviders)] }
    await saveSettings(value, admin.id)
    await audit({ actorId: admin.id, action: 'settings.update', entityType: 'platform_settings', entityId: 'platform', metadata: { before, after: value } })
    revalidatePath('/admin/sozlamalar')
  },
)

// ------------------------------------------------------------------ broadcast

const audience = z.union([z.literal('all'), role])
const BATCH = 500

const broadcastInput = z.object({
  audience,
  title: z.string().trim().min(3, "Kamida 3 ta belgi").max(120),
  body: z.string().trim().min(3, "Kamida 3 ta belgi").max(1000),
  link: z
    .string()
    .trim()
    .max(300)
    .optional()
    .refine((v) => !v || safeNext(v) !== null, "Havola sayt ichidagi yo'l bo'lsin (masalan /auktsion)"),
  sms: checkbox,
  email: checkbox,
})

/** Validates the whole message and returns how many users would receive it. */
export const previewBroadcast = action(broadcastInput, async (input) => {
  await requireAdmin()
  return { count: await countAudience(input.audience) }
})

export const sendBroadcast = action(
  broadcastInput,
  async (input) => {
    const admin = await requireAdmin()
    if (!(await rateLimit(`broadcast:${admin.id}`, 5, 3600))) throw new UserError("Soatiga 5 tadan ortiq xabar yuborib bo'lmaydi")
    const channels = [...(input.sms ? (['sms'] as const) : []), ...(input.email ? (['email'] as const) : [])]
    const link = input.link ? (safeNext(input.link) ?? undefined) : undefined
    const db = getDb()
    let sent = 0
    let lastId: string | null = null
    // shortcut: runs inside the request (keyset batches of 500); move to a queue/worker past ~100k recipients.
    for (;;) {
      const batch: { id: string }[] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(audienceWhere(input.audience), lastId ? gt(users.id, lastId) : undefined))
        .orderBy(users.id)
        .limit(BATCH)
      if (batch.length === 0) break
      await notify(batch.map((b) => b.id), { kind: 'system', title: input.title, body: input.body, link, channels })
      sent += batch.length
      lastId = batch[batch.length - 1]?.id ?? null
      if (batch.length < BATCH) break
    }
    await audit({
      actorId: admin.id,
      action: 'admin.broadcast',
      entityType: 'notification',
      metadata: { audience: input.audience, channels, title: input.title, recipients: sent },
    })
    return { count: sent }
  },
)
