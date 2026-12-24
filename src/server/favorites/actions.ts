'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { action, UserError, type ActionResult } from '@/lib/action'
import { requireUser } from '@/lib/auth/rbac'
import { getDb, schema } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'

const toggle = action(z.object({ propertyId: z.string().uuid() }), async ({ propertyId }) => {
  const user = await requireUser()
  if (!(await rateLimit(`fav:${user.id}`, 120, 3600))) throw new UserError("Juda ko'p so'rov. Birozdan so'ng urinib ko'ring")
  const db = getDb()
  const favorite = await db.transaction(async (tx) => {
    const removed = await tx
      .delete(schema.favorites)
      .where(and(eq(schema.favorites.userId, user.id), eq(schema.favorites.propertyId, propertyId)))
      .returning({ id: schema.favorites.propertyId })
    if (removed.length > 0) return false
    const [prop] = await tx
      .select({ status: schema.properties.status })
      .from(schema.properties)
      .where(eq(schema.properties.id, propertyId))
      .limit(1)
    if (!prop || prop.status !== 'active') throw new UserError("E'lon topilmadi yoki faol emas")
    await tx.insert(schema.favorites).values({ userId: user.id, propertyId }).onConflictDoNothing()
    await tx.insert(schema.propertyEvents).values({ userId: user.id, propertyId, kind: 'favorite' })
    return true
  })
  revalidatePath('/sevimlilar')
  return { favorite }
})

/** Adds or removes a listing from the signed-in user's favorites. */
export async function toggleFavorite(propertyId: string): Promise<ActionResult<{ favorite: boolean }>> {
  return toggle({ propertyId })
}
