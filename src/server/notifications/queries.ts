import 'server-only'
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'

export const NOTIFICATIONS_PAGE_SIZE = 20
const n = schema.notifications

export type NotificationRow = typeof n.$inferSelect

export async function listNotifications(
  userId: string,
  page: number,
  opts: { unreadOnly?: boolean } = {},
): Promise<{ items: NotificationRow[]; total: number; unread: number; pageCount: number }> {
  const db = getDb()
  const where = and(eq(n.userId, userId), opts.unreadOnly ? isNull(n.readAt) : undefined)
  const [items, [counts]] = await Promise.all([
    db
      .select()
      .from(n)
      .where(where)
      .orderBy(desc(n.createdAt), desc(n.id))
      .limit(NOTIFICATIONS_PAGE_SIZE)
      .offset((page - 1) * NOTIFICATIONS_PAGE_SIZE),
    db
      .select({
        total: opts.unreadOnly ? sql<number>`count(*) filter (where ${n.readAt} is null)::int` : sql<number>`count(*)::int`,
        unread: sql<number>`count(*) filter (where ${n.readAt} is null)::int`,
      })
      .from(n)
      .where(eq(n.userId, userId)),
  ])
  const total = counts?.total ?? 0
  return { items, total, unread: counts?.unread ?? 0, pageCount: Math.max(1, Math.ceil(total / NOTIFICATIONS_PAGE_SIZE)) }
}
