import 'server-only'
import { and, eq, gt, lt } from 'drizzle-orm'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import { getDb, schema } from '@/lib/db'
import { randomToken, sha256 } from '@/lib/crypto'
import type { User } from '@/lib/db/schema'

export const SESSION_COOKIE = 'mulk_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const RENEW_BEFORE_MS = 15 * 24 * 60 * 60 * 1000

export type SessionUser = Omit<User, 'passwordHash' | 'totpSecretEnc'>

export async function clientInfo(): Promise<{ ip: string | null; userAgent: string | null }> {
  const h = await headers()
  // X-Real-IP is set by our reverse proxy (deploy/Caddyfile) from the TCP peer and cannot be spoofed by clients.
  const ip = h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || null
  return { ip, userAgent: h.get('user-agent')?.slice(0, 500) ?? null }
}

/** Creates a DB session and sets the httpOnly cookie. Only the token hash is stored. */
export async function createSession(userId: string, opts: { twoFactorVerified: boolean }): Promise<void> {
  const token = randomToken(32)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  const { ip, userAgent } = await clientInfo()
  await getDb().insert(schema.sessions).values({
    id: sha256(token),
    userId,
    expiresAt,
    twoFactorVerified: opts.twoFactorVerified,
    ip,
    userAgent,
  })
  await setSessionCookie(token, expiresAt)
}

async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  ;(await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  })
}

type ValidSession = { sessionId: string; user: SessionUser; twoFactorVerified: boolean }

async function loadSession(): Promise<ValidSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token || token.length > 100) return null
  const db = getDb()
  const id = sha256(token)
  const rows = await db
    .select({ session: schema.sessions, user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.id, id), gt(schema.sessions.expiresAt, new Date())))
    .limit(1)
  const row = rows[0]
  if (!row || row.user.status !== 'active') return null

  // Sliding expiry: extend sessions that are past half their lifetime.
  if (row.session.expiresAt.getTime() - Date.now() < RENEW_BEFORE_MS) {
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
    await db.update(schema.sessions).set({ expiresAt }).where(eq(schema.sessions.id, id))
    try {
      await setSessionCookie(token, expiresAt)
    } catch {
      // cookies are read-only while rendering a Server Component; DB expiry is extended anyway
    }
  }
  const { passwordHash: _p, totpSecretEnc: _t, ...user } = row.user
  return { sessionId: id, user, twoFactorVerified: row.session.twoFactorVerified }
}

/** Per-request cached session lookup. */
export const getSession = cache(loadSession)

/** Fully authenticated user (2FA passed), or null. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const s = await getSession()
  return s && s.twoFactorVerified ? s.user : null
}

export async function markTwoFactorVerified(sessionId: string): Promise<void> {
  await getDb().update(schema.sessions).set({ twoFactorVerified: true }).where(eq(schema.sessions.id, sessionId))
}

export async function destroySession(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (token) await getDb().delete(schema.sessions).where(eq(schema.sessions.id, sha256(token)))
  jar.delete(SESSION_COOKIE)
}

export async function destroyAllSessions(userId: string): Promise<void> {
  await getDb().delete(schema.sessions).where(eq(schema.sessions.userId, userId))
}

export async function purgeExpiredSessions(): Promise<void> {
  await getDb().delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()))
}
