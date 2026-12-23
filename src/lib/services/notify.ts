import 'server-only'
import { eq, inArray } from 'drizzle-orm'
import { getDb, schema, type Tx } from '@/lib/db'
import { env } from '@/lib/env'

export type NotificationInput = {
  kind: string
  title: string
  body: string
  link?: string
  /** also send SMS / email if the user allows it */
  channels?: ('sms' | 'email')[]
}

let eskizToken: { value: string; expiresAt: number } | undefined

async function eskizAuth(): Promise<string> {
  const e = env()
  if (eskizToken && eskizToken.expiresAt > Date.now()) return eskizToken.value
  const form = new FormData()
  form.set('email', e.ESKIZ_EMAIL ?? '')
  form.set('password', e.ESKIZ_PASSWORD ?? '')
  const res = await fetch('https://notify.eskiz.uz/api/auth/login', { method: 'POST', body: form, signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`Eskiz auth failed: ${res.status}`)
  const json = (await res.json()) as { data?: { token?: string } }
  const token = json.data?.token
  if (!token) throw new Error('Eskiz auth: no token')
  eskizToken = { value: token, expiresAt: Date.now() + 25 * 24 * 3600 * 1000 }
  return token
}

/** Sends an SMS through Eskiz.uz, or logs it when Eskiz is not configured. */
export async function sendSms(phone: string, text: string): Promise<void> {
  const e = env()
  if (!e.ESKIZ_EMAIL || !e.ESKIZ_PASSWORD) {
    console.info(`[sms:dev] to=${phone} text=${text}`)
    return
  }
  const form = new FormData()
  form.set('mobile_phone', phone.replace(/^\+/, ''))
  form.set('message', text)
  form.set('from', '4546')
  const res = await fetch('https://notify.eskiz.uz/api/message/sms/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await eskizAuth()}` },
    body: form,
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`Eskiz send failed: ${res.status}`)
}

/** Sends an email through Resend, or logs it when not configured. */
export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  const e = env()
  if (!e.RESEND_API_KEY || !e.EMAIL_FROM) {
    console.info(`[email:dev] to=${to} subject=${subject}`)
    return
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: e.EMAIL_FROM, to, subject, text }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`Resend failed: ${res.status}`)
}

/**
 * In-app notification for each user, plus SMS/email per user preference.
 * The in-app row is written in `tx` when given; external delivery is best-effort and never throws.
 */
export async function notify(userIds: string[], input: NotificationInput, tx?: Tx): Promise<void> {
  if (userIds.length === 0) return
  const db = tx ?? getDb()
  await db.insert(schema.notifications).values(
    userIds.map((userId) => ({ userId, kind: input.kind, title: input.title, body: input.body, link: input.link ?? null })),
  )
  if (!input.channels?.length) return
  const recipients = await db
    .select({ email: schema.users.email, phone: schema.users.phone, notifyEmail: schema.users.notifyEmail, notifySms: schema.users.notifySms })
    .from(schema.users)
    .where(inArray(schema.users.id, userIds))
  const link = input.link ? `${env().APP_URL}${input.link}` : ''
  const deliveries = recipients.flatMap((r) => [
    input.channels?.includes('sms') && r.notifySms && r.phone ? sendSms(r.phone, `3D MULK: ${input.title}. ${input.body}`.slice(0, 480)) : null,
    input.channels?.includes('email') && r.notifyEmail ? sendEmail(r.email, `3D MULK — ${input.title}`, `${input.body}\n\n${link}`) : null,
  ])
  const results = await Promise.allSettled(deliveries.filter((d): d is Promise<void> => d !== null))
  for (const r of results) if (r.status === 'rejected') console.error('[notify] delivery failed', r.reason)
}

export async function markAllRead(userId: string): Promise<void> {
  await getDb().update(schema.notifications).set({ readAt: new Date() }).where(eq(schema.notifications.userId, userId))
}
