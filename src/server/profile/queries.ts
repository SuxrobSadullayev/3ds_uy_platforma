import 'server-only'
import { and, desc, eq, gt, sql } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'

export type SessionRow = {
  handle: string
  ip: string | null
  userAgent: string | null
  createdAt: Date
  current: boolean
}

/** Session ids are token hashes; only a 16-char prefix ("handle") is exposed to the browser. */
export const SESSION_HANDLE_LENGTH = 16

export async function listActiveSessions(userId: string, currentSessionId: string): Promise<SessionRow[]> {
  const rows = await getDb()
    .select({ id: schema.sessions.id, ip: schema.sessions.ip, userAgent: schema.sessions.userAgent, createdAt: schema.sessions.createdAt })
    .from(schema.sessions)
    .where(and(eq(schema.sessions.userId, userId), gt(schema.sessions.expiresAt, new Date()), eq(schema.sessions.twoFactorVerified, true)))
    .orderBy(desc(schema.sessions.createdAt))
    .limit(50)
  return rows.map((r) => ({
    handle: r.id.slice(0, SESSION_HANDLE_LENGTH),
    ip: r.ip,
    userAgent: r.userAgent,
    createdAt: r.createdAt,
    current: r.id === currentSessionId,
  }))
}

export async function getLatestKyc(userId: string) {
  const [row] = await getDb()
    .select({
      id: schema.kycSubmissions.id,
      documentType: schema.kycSubmissions.documentType,
      documentLast4: schema.kycSubmissions.documentLast4,
      status: schema.kycSubmissions.status,
      note: schema.kycSubmissions.note,
      createdAt: schema.kycSubmissions.createdAt,
      reviewedAt: schema.kycSubmissions.reviewedAt,
    })
    .from(schema.kycSubmissions)
    .where(eq(schema.kycSubmissions.userId, userId))
    .orderBy(desc(schema.kycSubmissions.createdAt))
    .limit(1)
  return row ?? null
}

export async function getReferralStats(userId: string): Promise<{ code: string; bonusPoints: number; referred: number }> {
  const db = getDb()
  const [[me], [cnt]] = await Promise.all([
    db
      .select({ code: schema.users.referralCode, bonusPoints: schema.users.bonusPoints })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.users)
      .where(eq(schema.users.referredById, userId)),
  ])
  return { code: me?.code ?? '', bonusPoints: me?.bonusPoints ?? 0, referred: cnt?.n ?? 0 }
}

export async function listMyPayments(userId: string) {
  return getDb()
    .select({
      id: schema.payments.id,
      purpose: schema.payments.purpose,
      amount: schema.payments.amount,
      provider: schema.payments.provider,
      status: schema.payments.status,
      createdAt: schema.payments.createdAt,
      paidAt: schema.payments.paidAt,
    })
    .from(schema.payments)
    .where(eq(schema.payments.userId, userId))
    .orderBy(desc(schema.payments.createdAt))
    .limit(100)
}
