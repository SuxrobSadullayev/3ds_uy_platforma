'use server'

import { and, eq, isNull, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { action } from '@/lib/action'
import { requireUser } from '@/lib/auth/rbac'
import { safeNext } from '@/lib/auth/roles'
import { getCurrentUser } from '@/lib/auth/session'
import { getDb, schema } from '@/lib/db'
import { uuid } from '@/lib/validation/common'

const n = schema.notifications

export const markNotificationRead = action(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireUser()
  await getDb()
    .update(n)
    .set({ readAt: new Date() })
    .where(and(eq(n.id, id), eq(n.userId, user.id), isNull(n.readAt)))
  revalidatePath('/', 'layout')
})

export const markAllNotificationsRead = action(z.object({}), async () => {
  const user = await requireUser()
  await getDb()
    .update(n)
    .set({ readAt: new Date() })
    .where(and(eq(n.userId, user.id), isNull(n.readAt)))
  revalidatePath('/', 'layout')
})

/** Form action: marks the notification read and follows its (same-origin only) link. */
export async function openNotification(id: string): Promise<void> {
  const user = await getCurrentUser()
  if (!user) redirect('/kirish')
  if (!uuid.safeParse(id).success) redirect('/bildirishnomalar')
  const [row] = await getDb()
    .update(n)
    .set({ readAt: sql`coalesce(${n.readAt}, now())` })
    .where(and(eq(n.id, id), eq(n.userId, user.id)))
    .returning({ link: n.link })
  revalidatePath('/', 'layout')
  redirect(safeNext(row?.link) ?? '/bildirishnomalar')
}
