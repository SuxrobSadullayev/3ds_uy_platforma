import 'server-only'
import { eq, sql } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'

/**
 * Counts a property view. Signed-in viewers get one 'view' event per property per hour (AI Match feedback);
 * guests are deduplicated per IP per hour. The owner's own visits are never counted.
 */
export async function recordPropertyView(input: { propertyId: string; ownerId: string; viewerId: string | null; ip: string | null }): Promise<void> {
  const { propertyId, ownerId, viewerId, ip } = input
  if (viewerId === ownerId) return
  const db = getDb()
  if (viewerId) {
    const inserted = await db.execute(sql`
      insert into ${schema.propertyEvents} (user_id, property_id, kind)
      select ${viewerId}, ${propertyId}, 'view'
      where not exists (
        select 1 from ${schema.propertyEvents}
        where user_id = ${viewerId} and property_id = ${propertyId} and kind = 'view' and created_at > now() - interval '1 hour'
      )
    `)
    if (!inserted.rowCount) return
  } else {
    if (!ip || !(await rateLimit(`view:${ip}:${propertyId}`, 1, 3600))) return
  }
  await db
    .update(schema.properties)
    .set({ viewsCount: sql`${schema.properties.viewsCount} + 1`, updatedAt: sql`${schema.properties.updatedAt}` })
    .where(eq(schema.properties.id, propertyId))
}
