'use server'

import { and, eq, sql } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { hashPassword, verifyPassword } from '@/lib/auth/password'
import { ROLE_HOME, safeNext } from '@/lib/auth/roles'
import { clientInfo, createSession, destroySession, getSession, markTwoFactorVerified } from '@/lib/auth/session'
import { verifyTotp } from '@/lib/auth/totp'
import { decrypt, randomToken } from '@/lib/crypto'
import { getDb, schema } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'
import { loginSchema, registerSchema, totpSchema } from '@/lib/validation/auth'

const REFERRAL_BONUS = 100

let dummy: Promise<string> | undefined
const dummyHash = () => (dummy ??= hashPassword(randomToken(16)))

function newReferralCode(): string {
  return randomToken(8).replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase().padEnd(8, 'X')
}

export const register = formAction(registerSchema, async (input) => {
  const { ip } = await clientInfo()
  if (!(await rateLimit(`register:${ip ?? 'unknown'}`, 10, 3600))) {
    throw new UserError("Juda ko'p urinish. Bir soatdan so'ng qayta urinib ko'ring")
  }
  const db = getDb()
  const passwordHash = await hashPassword(input.password)

  const userId = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ email: schema.users.email, phone: schema.users.phone })
      .from(schema.users)
      .where(sql`lower(${schema.users.email}) = ${input.email} or ${schema.users.phone} = ${input.phone}`)
      .limit(1)
    if (existing[0]) {
      throw new UserError(
        existing[0].email.toLowerCase() === input.email
          ? "Bu email bilan ro'yxatdan o'tilgan"
          : "Bu telefon raqam bilan ro'yxatdan o'tilgan",
      )
    }

    let referredById: string | null = null
    if (input.referralCode) {
      const [referrer] = await tx
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.referralCode, input.referralCode))
        .limit(1)
      referredById = referrer?.id ?? null
    }

    let organizationId: string | null = null
    if ((input.role === 'company' || input.role === 'bank') && input.organizationName && input.organizationTin) {
      const [org] = await tx
        .insert(schema.organizations)
        .values({ type: input.role, name: input.organizationName, tin: input.organizationTin, phone: input.phone })
        .onConflictDoNothing()
        .returning({ id: schema.organizations.id })
      if (!org) throw new UserError("Bu STIR bilan tashkilot allaqachon ro'yxatdan o'tgan. Tashkilot administratoriga murojaat qiling")
      organizationId = org.id
    }

    const [user] = await tx
      .insert(schema.users)
      .values({
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        passwordHash,
        role: input.role,
        organizationId,
        referralCode: newReferralCode(),
        referredById,
      })
      .returning({ id: schema.users.id })
    if (!user) throw new Error('user insert returned nothing')

    if (referredById) {
      await tx
        .update(schema.users)
        .set({ bonusPoints: sql`${schema.users.bonusPoints} + ${REFERRAL_BONUS}` })
        .where(eq(schema.users.id, referredById))
      await tx.insert(schema.notifications).values({
        userId: referredById,
        kind: 'referral',
        title: "Do'stingiz qo'shildi",
        body: `Taklifingiz bo'yicha yangi foydalanuvchi ro'yxatdan o'tdi. Sizga ${REFERRAL_BONUS} bonus ball berildi.`,
        link: '/profil',
      })
    }
    await audit({ actorId: user.id, action: 'user.register', entityType: 'user', entityId: user.id, metadata: { role: input.role } }, tx)
    return user.id
  })

  await createSession(userId, { twoFactorVerified: true })
  redirect(ROLE_HOME[input.role])
})

export const login = formAction(loginSchema, async (input) => {
  const { ip } = await clientInfo()
  // Per-IP and per-account limits slow down credential stuffing and targeted guessing.
  const allowed =
    (await rateLimit(`login-ip:${ip ?? 'unknown'}`, 30, 900)) && (await rateLimit(`login-acct:${input.email}`, 8, 900))
  if (!allowed) throw new UserError("Juda ko'p urinish. 15 daqiqadan so'ng qayta urinib ko'ring")

  const db = getDb()
  const [user] = await db
    .select()
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${input.email}`)
    .limit(1)
  // Verify against a dummy hash when the user is unknown so timing does not reveal registered emails.
  const ok = await verifyPassword(user?.passwordHash ?? (await dummyHash()), input.password)
  if (!user || !ok) {
    await audit({ actorId: user?.id ?? null, action: 'auth.login_failed', entityType: 'user', entityId: user?.id, metadata: { email: input.email } })
    throw new UserError("Email yoki parol noto'g'ri")
  }
  if (user.status !== 'active') throw new UserError("Hisobingiz bloklangan. Qo'llab-quvvatlash xizmatiga murojaat qiling")

  await createSession(user.id, { twoFactorVerified: !user.totpEnabled })
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, user.id))
  await audit({ actorId: user.id, action: 'auth.login', entityType: 'user', entityId: user.id })

  const next = safeNext(input.next)
  if (user.totpEnabled) redirect(`/kirish/2fa${next ? `?next=${encodeURIComponent(next)}` : ''}`)
  redirect(next ?? ROLE_HOME[user.role])
})

export const verifyTwoFactor = formAction(totpSchema.extend({ next: loginSchema.shape.next }), async (input) => {
  const session = await getSession()
  if (!session) redirect('/kirish')
  if (!(await rateLimit(`totp:${session.sessionId}`, 5, 300))) {
    await destroySession()
    throw new UserError("Juda ko'p noto'g'ri urinish. Qaytadan kiring")
  }
  const [row] = await getDb()
    .select({ secret: schema.users.totpSecretEnc })
    .from(schema.users)
    .where(and(eq(schema.users.id, session.user.id), eq(schema.users.totpEnabled, true)))
    .limit(1)
  if (!row?.secret || !verifyTotp(decrypt(row.secret), input.code)) throw new UserError("Kod noto'g'ri")
  await markTwoFactorVerified(session.sessionId)
  redirect(safeNext(input.next) ?? ROLE_HOME[session.user.role])
})

export async function logout(): Promise<void> {
  await destroySession()
  redirect('/')
}
