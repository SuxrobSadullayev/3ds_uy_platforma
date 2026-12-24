'use server'

import { and, eq, like, ne } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import QRCode from 'qrcode'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { hashPassword, verifyPassword } from '@/lib/auth/password'
import { requireUser } from '@/lib/auth/rbac'
import { getSession } from '@/lib/auth/session'
import { generateTotpSecret, totpUri, verifyTotp } from '@/lib/auth/totp'
import { decrypt, encrypt } from '@/lib/crypto'
import { getDb, schema } from '@/lib/db'
import { LOCALE_COOKIE, LOCALES } from '@/lib/i18n/config'
import { rateLimit } from '@/lib/rate-limit'
import { notify } from '@/lib/services/notify'
import { deleteObject, newStorageKey, putObject, sniffMatches } from '@/lib/services/storage'
import { checkbox, password, uzPhone } from '@/lib/validation/common'
import { SESSION_HANDLE_LENGTH } from './queries'
import { KYC_DOCUMENT_TYPES, KYC_FILE_MAX_BYTES, KYC_FILE_MIME, kycDocumentNumber, last4 } from './rules'

const users = schema.users
const TOO_MANY = "Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring"

async function limit(key: string, max: number, windowSeconds: number): Promise<void> {
  if (!(await rateLimit(key, max, windowSeconds))) throw new UserError(TOO_MANY)
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | null
  return e?.code === '23505' || e?.cause?.code === '23505'
}

async function loadSecrets(userId: string) {
  const [row] = await getDb()
    .select({ passwordHash: users.passwordHash, totpSecretEnc: users.totpSecretEnc, totpEnabled: users.totpEnabled, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)
  if (!row) throw new UserError('Foydalanuvchi topilmadi')
  return row
}

// ------------------------------------------------------------------ personal

export const updatePersonal = formAction(
  z.object({
    fullName: z.string().trim().min(3, "Ism-familiyani to'liq kiriting").max(120),
    phone: uzPhone,
    locale: z.enum(LOCALES),
  }),
  async (input) => {
    const user = await requireUser()
    await limit(`profile-update:${user.id}`, 20, 3600)
    const db = getDb()
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.phone, input.phone), ne(users.id, user.id)))
      .limit(1)
    if (taken) throw new UserError("Bu telefon raqam boshqa hisobga biriktirilgan")
    try {
      await db.update(users).set({ fullName: input.fullName, phone: input.phone, locale: input.locale }).where(eq(users.id, user.id))
    } catch (err) {
      if (isUniqueViolation(err)) throw new UserError("Bu telefon raqam boshqa hisobga biriktirilgan")
      throw err
    }
    ;(await cookies()).set(LOCALE_COOKIE, input.locale, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
    await audit({
      actorId: user.id,
      action: 'profile.update',
      entityType: 'user',
      entityId: user.id,
      metadata: { phoneChanged: input.phone !== user.phone, localeChanged: input.locale !== user.locale },
    })
    revalidatePath('/', 'layout')
  },
)

export const updateNotificationPrefs = formAction(z.object({ notifyEmail: checkbox, notifySms: checkbox }), async (input) => {
  const user = await requireUser()
  await limit(`profile-prefs:${user.id}`, 30, 3600)
  await getDb().update(users).set({ notifyEmail: input.notifyEmail, notifySms: input.notifySms }).where(eq(users.id, user.id))
  await audit({ actorId: user.id, action: 'profile.notification_prefs', entityType: 'user', entityId: user.id, metadata: input })
  revalidatePath('/profil/sozlamalar')
})

// ------------------------------------------------------------------ password

export const changePassword = formAction(
  z
    .object({
      currentPassword: z.string().min(1, 'Joriy parolni kiriting').max(128),
      newPassword: password,
      confirmPassword: z.string().max(128),
    })
    .refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'Parollar mos kelmadi' })
    .refine((v) => v.newPassword !== v.currentPassword, { path: ['newPassword'], message: "Yangi parol joriy paroldan farq qilsin" }),
  async (input) => {
    const user = await requireUser()
    const session = await getSession()
    if (!session) throw new UserError('Avval tizimga kiring')
    await limit(`password-change:${user.id}`, 5, 900)
    const secrets = await loadSecrets(user.id)
    if (!(await verifyPassword(secrets.passwordHash, input.currentPassword))) {
      await audit({ actorId: user.id, action: 'auth.password_change_failed', entityType: 'user', entityId: user.id })
      throw new UserError("Joriy parol noto'g'ri")
    }
    const passwordHash = await hashPassword(input.newPassword)
    const db = getDb()
    await db.transaction(async (tx) => {
      await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id))
      // a changed password must log out every other device
      await tx.delete(schema.sessions).where(and(eq(schema.sessions.userId, user.id), ne(schema.sessions.id, session.sessionId)))
      await audit({ actorId: user.id, action: 'auth.password_change', entityType: 'user', entityId: user.id }, tx)
    })
    await notify([user.id], {
      kind: 'security',
      title: "Parol o'zgartirildi",
      body: "Hisobingiz paroli o'zgartirildi. Agar bu siz bo'lmasangiz, darhol qo'llab-quvvatlash xizmatiga murojaat qiling.",
      link: '/profil/xavfsizlik',
      channels: ['email'],
    })
    revalidatePath('/profil/xavfsizlik')
  },
)

// ------------------------------------------------------------------ 2FA (TOTP)

/** Generates a new pending secret (stored encrypted, not yet enabled) and returns it with a QR code. */
export const startTotpSetup = action(z.object({}), async () => {
  const user = await requireUser()
  await limit(`totp-setup:${user.id}`, 10, 3600)
  const secrets = await loadSecrets(user.id)
  if (secrets.totpEnabled) throw new UserError('Ikki bosqichli himoya allaqachon yoqilgan')
  const secret = generateTotpSecret()
  await getDb().update(users).set({ totpSecretEnc: encrypt(secret) }).where(and(eq(users.id, user.id), eq(users.totpEnabled, false)))
  const uri = totpUri(secret, secrets.email)
  const qr = await QRCode.toDataURL(uri, { errorCorrectionLevel: 'M', margin: 1, width: 220 })
  return { secret, qr }
})

export const confirmTotp = formAction(z.object({ code: z.string().trim().regex(/^\d{6}$/, '6 xonali kodni kiriting') }), async ({ code }) => {
  const user = await requireUser()
  await limit(`totp-confirm:${user.id}`, 5, 300)
  const secrets = await loadSecrets(user.id)
  if (secrets.totpEnabled) throw new UserError('Ikki bosqichli himoya allaqachon yoqilgan')
  if (!secrets.totpSecretEnc) throw new UserError("Avval sozlashni boshlang")
  if (!verifyTotp(decrypt(secrets.totpSecretEnc), code)) throw new UserError("Kod noto'g'ri. Ilovadagi joriy kodni kiriting")
  await getDb().transaction(async (tx) => {
    await tx.update(users).set({ totpEnabled: true }).where(eq(users.id, user.id))
    await audit({ actorId: user.id, action: 'auth.2fa_enable', entityType: 'user', entityId: user.id }, tx)
  })
  await notify([user.id], {
    kind: 'security',
    title: 'Ikki bosqichli himoya yoqildi',
    body: "Endi tizimga kirishda autentifikator ilovasidagi kod so'raladi.",
    link: '/profil/xavfsizlik',
    channels: ['email'],
  })
  revalidatePath('/profil/xavfsizlik')
})

export const disableTotp = formAction(
  z.object({
    password: z.string().min(1, 'Parolni kiriting').max(128),
    code: z.string().trim().regex(/^\d{6}$/, '6 xonali kodni kiriting'),
  }),
  async (input) => {
    const user = await requireUser()
    await limit(`totp-disable:${user.id}`, 5, 900)
    const secrets = await loadSecrets(user.id)
    if (!secrets.totpEnabled || !secrets.totpSecretEnc) throw new UserError("Ikki bosqichli himoya yoqilmagan")
    const ok =
      (await verifyPassword(secrets.passwordHash, input.password)) && verifyTotp(decrypt(secrets.totpSecretEnc), input.code)
    if (!ok) {
      await audit({ actorId: user.id, action: 'auth.2fa_disable_failed', entityType: 'user', entityId: user.id })
      throw new UserError("Parol yoki kod noto'g'ri")
    }
    await getDb().transaction(async (tx) => {
      await tx.update(users).set({ totpEnabled: false, totpSecretEnc: null }).where(eq(users.id, user.id))
      await audit({ actorId: user.id, action: 'auth.2fa_disable', entityType: 'user', entityId: user.id }, tx)
    })
    await notify([user.id], {
      kind: 'security',
      title: "Ikki bosqichli himoya o'chirildi",
      body: "Agar bu siz bo'lmasangiz, darhol parolni almashtiring va qo'llab-quvvatlash xizmatiga murojaat qiling.",
      link: '/profil/xavfsizlik',
      channels: ['email'],
    })
    revalidatePath('/profil/xavfsizlik')
  },
)

// ------------------------------------------------------------------ sessions

export const revokeSession = action(z.object({ handle: z.string().regex(new RegExp(`^[0-9a-f]{${SESSION_HANDLE_LENGTH}}$`)) }), async ({ handle }) => {
  const user = await requireUser()
  const session = await getSession()
  if (!session) throw new UserError('Avval tizimga kiring')
  await limit(`session-revoke:${user.id}`, 30, 3600)
  if (session.sessionId.startsWith(handle)) throw new UserError("Joriy seansni bu yerda yakunlab bo'lmaydi — «Chiqish» tugmasidan foydalaning")
  const deleted = await getDb()
    .delete(schema.sessions)
    .where(and(eq(schema.sessions.userId, user.id), like(schema.sessions.id, `${handle}%`), ne(schema.sessions.id, session.sessionId)))
    .returning({ id: schema.sessions.id })
  if (deleted.length === 0) throw new UserError('Seans topilmadi')
  await audit({ actorId: user.id, action: 'auth.session_revoke', entityType: 'session', entityId: handle })
  revalidatePath('/profil/xavfsizlik')
})

export const revokeOtherSessions = action(z.object({}), async () => {
  const user = await requireUser()
  const session = await getSession()
  if (!session) throw new UserError('Avval tizimga kiring')
  await limit(`session-revoke:${user.id}`, 30, 3600)
  const deleted = await getDb()
    .delete(schema.sessions)
    .where(and(eq(schema.sessions.userId, user.id), ne(schema.sessions.id, session.sessionId)))
    .returning({ id: schema.sessions.id })
  await audit({ actorId: user.id, action: 'auth.session_revoke_all', entityType: 'user', entityId: user.id, metadata: { count: deleted.length } })
  revalidatePath('/profil/xavfsizlik')
  return { count: deleted.length }
})

// ------------------------------------------------------------------ KYC

export const submitKyc = formAction(
  z.object({
    documentType: z.enum(KYC_DOCUMENT_TYPES, { error: 'Hujjat turini tanlang' }),
    documentNumber: kycDocumentNumber,
    file: z.instanceof(File, { error: 'Hujjat suratini yuklang' }),
  }),
  async (input) => {
    const user = await requireUser()
    await limit(`kyc-submit:${user.id}`, 5, 86_400)
    const file = input.file
    if (file.size === 0) throw new UserError('Hujjat suratini yuklang')
    if (!(KYC_FILE_MIME as readonly string[]).includes(file.type)) throw new UserError('Faqat JPG, PNG yoki PDF fayl yuklash mumkin')
    if (file.size > KYC_FILE_MAX_BYTES) throw new UserError('Fayl hajmi 10 MB dan oshmasin')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!sniffMatches(file.type, bytes.subarray(0, 16))) throw new UserError('Fayl mazmuni uning turiga mos emas')

    const key = newStorageKey('kyc', file.type)
    await putObject(key, bytes, file.type)
    try {
      await getDb().transaction(async (tx) => {
        // lock the user row: one pending submission at a time, even with parallel requests
        const [me] = await tx.select({ kycStatus: users.kycStatus }).from(users).where(eq(users.id, user.id)).for('update')
        if (!me) throw new UserError('Foydalanuvchi topilmadi')
        if (me.kycStatus === 'verified') throw new UserError('Shaxsingiz allaqachon tasdiqlangan')
        if (me.kycStatus === 'pending') throw new UserError("Arizangiz ko'rib chiqilmoqda. Natijani kuting")
        const [row] = await tx
          .insert(schema.kycSubmissions)
          .values({
            userId: user.id,
            documentType: input.documentType,
            documentNumberEnc: encrypt(input.documentNumber),
            documentLast4: last4(input.documentNumber),
            fileKey: key,
          })
          .returning({ id: schema.kycSubmissions.id })
        if (!row) throw new Error('kyc insert returned nothing')
        await tx.update(users).set({ kycStatus: 'pending' }).where(eq(users.id, user.id))
        await audit({ actorId: user.id, action: 'kyc.submit', entityType: 'kyc_submission', entityId: row.id, metadata: { documentType: input.documentType } }, tx)
        const admins = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.role, 'super_admin'), eq(users.status, 'active')))
        await notify(
          admins.map((a) => a.id),
          { kind: 'kyc', title: 'Yangi KYC arizasi', body: `${user.fullName} shaxsini tasdiqlash uchun hujjat yubordi.`, link: '/admin/kyc' },
          tx,
        )
      })
    } catch (err) {
      await deleteObject(key).catch(() => undefined)
      throw err
    }
    revalidatePath('/profil/kyc')
  },
)
