'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { action, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { requireUser } from '@/lib/auth/rbac'
import { activeFilterCount, parseCatalogFilters } from '@/lib/catalog/filters'
import { getDb, schema } from '@/lib/db'
import { uuid } from '@/lib/validation/common'
import { rateLimit } from '@/lib/rate-limit'
import { getT } from '@/lib/i18n/server'
import { searchCriteria } from './filters'

const MAX_SAVED_SEARCHES = 20

/** Saves the catalog's current filters (passed as the URL query string). */
export const saveSearch = action(
  z.object({
    query: z.string().max(2000),
    name: z.string().trim().max(80).optional(),
    notify: z.boolean().optional(),
  }),
  async (input) => {
    const user = await requireUser('buyer')
    if (!(await rateLimit(`saved-search:${user.id}`, 30, 3600))) throw new UserError("Juda ko'p urinish. Keyinroq qayta urinib ko'ring")
    const filters = searchCriteria(parseCatalogFilters(new URLSearchParams(input.query.replace(/^\?/, ''))))
    if (activeFilterCount(filters) === 0) throw new UserError('Saqlash uchun kamida bitta filtr tanlang')

    const t = await getT()
    const name = input.name || autoName(filters, t)
    const db = getDb()
    const id = await db.transaction(async (tx) => {
      // serialize concurrent saves of the same user so the limit and duplicate checks hold
      await tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.id, user.id)).for('update')
      const existing = await tx
        .select({ filters: schema.savedSearches.filters })
        .from(schema.savedSearches)
        .where(eq(schema.savedSearches.userId, user.id))
      if (existing.length >= MAX_SAVED_SEARCHES) throw new UserError(`Ko'pi bilan ${MAX_SAVED_SEARCHES} ta qidiruv saqlash mumkin`)
      const key = JSON.stringify(sortKeys(filters))
      if (existing.some((s) => JSON.stringify(sortKeys(searchCriteria(parseCatalogFilters(s.filters)))) === key)) {
        throw new UserError('Bu qidiruv allaqachon saqlangan')
      }
      const [row] = await tx
        .insert(schema.savedSearches)
        .values({
          userId: user.id,
          name,
          filters: filters as Record<string, string | number | boolean>,
          notify: input.notify ?? true,
          // only listings published after saving are announced
          lastNotifiedAt: new Date(),
        })
        .returning({ id: schema.savedSearches.id })
      if (!row) throw new Error('saved search insert returned nothing')
      return row.id
    })
    revalidatePath('/xaridor/qidiruvlar')
    return { id }
  },
)

export const setSavedSearchNotify = action(z.object({ id: uuid, notify: z.boolean() }), async ({ id, notify }) => {
  const user = await requireUser('buyer')
  const rows = await getDb()
    .update(schema.savedSearches)
    .set({ notify, ...(notify ? { lastNotifiedAt: new Date() } : {}) })
    .where(and(eq(schema.savedSearches.id, id), eq(schema.savedSearches.userId, user.id)))
    .returning({ id: schema.savedSearches.id })
  if (rows.length === 0) throw new UserError('Qidiruv topilmadi')
  revalidatePath('/xaridor/qidiruvlar')
})

export const deleteSavedSearch = action(z.object({ id: uuid }), async ({ id }) => {
  const user = await requireUser('buyer')
  const rows = await getDb()
    .delete(schema.savedSearches)
    .where(and(eq(schema.savedSearches.id, id), eq(schema.savedSearches.userId, user.id)))
    .returning({ id: schema.savedSearches.id })
  if (rows.length === 0) throw new UserError('Qidiruv topilmadi')
  await audit({ actorId: user.id, action: 'saved_search.delete', entityType: 'saved_search', entityId: id })
  revalidatePath('/xaridor/qidiruvlar')
})

function sortKeys(o: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)))
}

type T = Awaited<ReturnType<typeof getT>>

function autoName(f: ReturnType<typeof searchCriteria>, t: T): string {
  const parts: string[] = []
  if (f.type) parts.push(t.common.propertyTypes[f.type])
  if (f.dealType) parts.push(t.common.dealTypes[f.dealType])
  if (f.district) parts.push(f.district)
  else if (f.region) parts.push(f.region)
  if (f.rooms) parts.push(`${f.rooms}${f.rooms >= 4 ? '+' : ''} ${t.common.units.rooms}`)
  if (f.q) parts.push(`“${f.q}”`)
  return (parts.join(', ') || t.buyer.searches.defaultName).slice(0, 80)
}
