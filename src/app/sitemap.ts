import { desc, eq, notInArray } from 'drizzle-orm'
import type { MetadataRoute } from 'next'
import { unstable_cache } from 'next/cache'
import { getDb, schema } from '@/lib/db'
import { env } from '@/lib/env'

// Rendered on request (the DB is not reachable at build time); DB reads are cached for an hour.
export const dynamic = 'force-dynamic'

const STATIC_PAGES: { path: string; changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly'; priority: number }[] = [
  { path: '/', changeFrequency: 'daily', priority: 1 },
  { path: '/mulklar', changeFrequency: 'daily', priority: 0.9 },
  { path: '/auktsion', changeFrequency: 'daily', priority: 0.8 },
  { path: '/rent-to-own', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/narx-baholash', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/ipoteka', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/haqimizda', changeFrequency: 'monthly', priority: 0.4 },
  { path: '/boglanish', changeFrequency: 'yearly', priority: 0.4 },
  { path: '/shartlar', changeFrequency: 'yearly', priority: 0.2 },
  { path: '/maxfiylik', changeFrequency: 'yearly', priority: 0.2 },
]

// Google accepts up to 50 000 URLs per sitemap file.
const MAX_PROPERTIES = 45_000
const MAX_AUCTIONS = 4_000

const loadEntries = unstable_cache(
  async () => {
    const db = getDb()
    const [properties, auctions] = await Promise.all([
      db
        .select({ id: schema.properties.id, updatedAt: schema.properties.updatedAt })
        .from(schema.properties)
        .where(eq(schema.properties.status, 'active'))
        .orderBy(desc(schema.properties.updatedAt))
        .limit(MAX_PROPERTIES),
      db
        .select({ id: schema.auctions.id, updatedAt: schema.auctions.updatedAt })
        .from(schema.auctions)
        .where(notInArray(schema.auctions.status, ['draft', 'cancelled']))
        .orderBy(desc(schema.auctions.updatedAt))
        .limit(MAX_AUCTIONS),
    ])
    // ISO strings: unstable_cache stores JSON
    return {
      properties: properties.map((p) => ({ id: p.id, updatedAt: p.updatedAt.toISOString() })),
      auctions: auctions.map((a) => ({ id: a.id, updatedAt: a.updatedAt.toISOString() })),
    }
  },
  ['sitemap-entries-v1'],
  { revalidate: 3600 },
)

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env().APP_URL.replace(/\/$/, '')
  const { properties, auctions } = await loadEntries()
  return [
    ...STATIC_PAGES.map((p) => ({ url: `${base}${p.path}`, changeFrequency: p.changeFrequency, priority: p.priority })),
    ...properties.map((p) => ({ url: `${base}/mulklar/${p.id}`, lastModified: p.updatedAt, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...auctions.map((a) => ({ url: `${base}/auktsion/${a.id}`, lastModified: a.updatedAt, changeFrequency: 'daily' as const, priority: 0.6 })),
  ]
}
