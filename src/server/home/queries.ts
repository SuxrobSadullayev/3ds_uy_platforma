import 'server-only'
import { and, asc, count, desc, eq, getTableName, gt, inArray, notInArray, sql, type Column } from 'drizzle-orm'
import { unstable_cache } from 'next/cache'
import { effectivePrice, pricePerM2 } from '@/lib/catalog/pricing'
import type { CatalogItem } from '@/lib/catalog/types'
import { getDb, schema } from '@/lib/db'
import type { PropertyType } from '@/lib/db/schema'
import { publicMediaUrl } from '@/lib/services/storage'

const { properties: p, propertyMedia: m, auctions: a } = schema

export type HomeStats = { activeListings: number; users: number; deals: number; auctions: number }
export type HomeCategory = { type: PropertyType; count: number }
export type HomeAuction = {
  id: string
  title: string
  lotNumber: string
  status: 'live' | 'scheduled'
  startingPrice: number
  currentPrice: number
  bidCount: number
  startsAt: string
  endsAt: string
  coverUrl: string | null
}
export type HomeData = { stats: HomeStats; categories: HomeCategory[]; featured: CatalogItem[]; auctions: HomeAuction[] }

const FEATURED_LIMIT = 6
const AUCTION_LIMIT = 3

/** "table"."column" — drizzle renders columns of a single-table select unqualified, which is ambiguous inside correlated subqueries. */
const outer = (col: Column) => sql`${sql.identifier(getTableName(col.table))}.${sql.identifier(col.name)}`

const coverKey = (propertyId: Column) =>
  sql<string | null>`(select ${m.storageKey} from ${m} where ${m.propertyId} = ${outer(propertyId)} and ${m.kind} = 'image' order by ${m.sortOrder} limit 1)`

async function loadStats(): Promise<HomeStats> {
  const db = getDb()
  const [listings, users, deals, auctions] = await Promise.all([
    db.select({ n: count() }).from(p).where(eq(p.status, 'active')),
    db.select({ n: count() }).from(schema.users).where(eq(schema.users.status, 'active')),
    db.select({ n: count() }).from(schema.deals).where(eq(schema.deals.status, 'completed')),
    db.select({ n: count() }).from(a).where(notInArray(a.status, ['draft', 'cancelled'])),
  ])
  return {
    activeListings: listings[0]?.n ?? 0,
    users: users[0]?.n ?? 0,
    deals: deals[0]?.n ?? 0,
    auctions: auctions[0]?.n ?? 0,
  }
}

async function loadCategories(): Promise<HomeCategory[]> {
  const rows = await getDb().select({ type: p.type, n: count() }).from(p).where(eq(p.status, 'active')).groupBy(p.type)
  const byType = new Map(rows.map((r) => [r.type, r.n]))
  return schema.propertyType.enumValues.map((type) => ({ type, count: byType.get(type) ?? 0 }))
}

async function loadFeatured(now: Date): Promise<CatalogItem[]> {
  const db = getDb()
  const cols = {
    id: p.id,
    title: p.title,
    type: p.type,
    dealType: p.dealType,
    price: p.price,
    discountPercent: p.discountPercent,
    discountUntil: p.discountUntil,
    areaM2: p.areaM2,
    rooms: p.rooms,
    floor: p.floor,
    totalFloors: p.totalFloors,
    yearBuilt: p.yearBuilt,
    region: p.region,
    district: p.district,
    address: p.address,
    lat: p.lat,
    lng: p.lng,
    tour360Url: p.tour360Url,
    r2oEnabled: p.r2oEnabled,
    mortgageAvailable: p.mortgageAvailable,
    installmentMonths: p.installmentMonths,
    featuredUntil: p.featuredUntil,
    cover: coverKey(p.id),
    has3d: sql<boolean>`exists(select 1 from ${m} where ${m.propertyId} = ${outer(p.id)} and ${m.kind} = 'model3d')`,
    hasPanorama: sql<boolean>`exists(select 1 from ${m} where ${m.propertyId} = ${outer(p.id)} and ${m.kind} = 'panorama')`,
    inAuction: sql<boolean>`exists(select 1 from ${a} where ${a.propertyId} = ${outer(p.id)} and ${a.status} in ('scheduled', 'live'))`,
  }
  const featured = await db
    .select(cols)
    .from(p)
    .where(and(eq(p.status, 'active'), gt(p.featuredUntil, now)))
    .orderBy(desc(p.featuredUntil))
    .limit(FEATURED_LIMIT)
  // top up with the newest active listings when there are not enough paid placements
  const rest =
    featured.length < FEATURED_LIMIT
      ? await db
          .select(cols)
          .from(p)
          .where(
            and(
              eq(p.status, 'active'),
              featured.length ? notInArray(p.id, featured.map((f) => f.id)) : undefined,
              sql`${p.type} <> 'state'`,
            ),
          )
          .orderBy(desc(p.publishedAt), desc(p.createdAt))
          .limit(FEATURED_LIMIT - featured.length)
      : []
  return [...featured, ...rest].map((r) => {
    const price = effectivePrice(r, now)
    return {
      id: r.id,
      title: r.title,
      type: r.type,
      dealType: r.dealType,
      price: price.price,
      originalPrice: price.original,
      discountPercent: price.discountPercent,
      discountUntil: price.discountUntil?.toISOString() ?? null,
      pricePerM2: r.dealType === 'sale' ? pricePerM2(price.price, r.areaM2) : null,
      areaM2: r.areaM2,
      rooms: r.rooms,
      floor: r.floor,
      totalFloors: r.totalFloors,
      yearBuilt: r.yearBuilt,
      region: r.region,
      district: r.district,
      address: r.address,
      lat: r.lat,
      lng: r.lng,
      coverUrl: r.cover ? publicMediaUrl(r.cover) : null,
      has3d: r.has3d,
      has360: r.hasPanorama || !!r.tour360Url,
      r2oEnabled: r.r2oEnabled,
      mortgageAvailable: r.mortgageAvailable,
      installmentMonths: r.installmentMonths,
      featured: !!r.featuredUntil && r.featuredUntil > now,
      inAuction: r.inAuction,
      isFavorite: null,
    }
  })
}

async function loadAuctions(): Promise<HomeAuction[]> {
  const rows = await getDb()
    .select({
      id: a.id,
      title: a.title,
      lotNumber: a.lotNumber,
      status: a.status,
      startingPrice: a.startingPrice,
      currentPrice: a.currentPrice,
      bidCount: a.bidCount,
      startsAt: a.startsAt,
      endsAt: a.endsAt,
      cover: coverKey(a.propertyId),
    })
    .from(a)
    .where(inArray(a.status, ['live', 'scheduled']))
    // live first (ending soonest), then upcoming (starting soonest)
    .orderBy(sql`case when ${a.status} = 'live' then 0 else 1 end`, asc(sql`case when ${a.status} = 'live' then ${a.endsAt} else ${a.startsAt} end`))
    .limit(AUCTION_LIMIT)
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    lotNumber: r.lotNumber,
    status: r.status === 'live' ? 'live' : 'scheduled',
    startingPrice: r.startingPrice,
    currentPrice: r.currentPrice,
    bidCount: r.bidCount,
    startsAt: r.startsAt.toISOString(),
    endsAt: r.endsAt.toISOString(),
    coverUrl: r.cover ? publicMediaUrl(r.cover) : null,
  }))
}

/** Everything the home page shows; public data only, cached for 60 s across visitors (all values JSON-safe). */
export const getHomeData = unstable_cache(
  async (): Promise<HomeData> => {
    const now = new Date()
    const [stats, categories, featured, auctions] = await Promise.all([loadStats(), loadCategories(), loadFeatured(now), loadAuctions()])
    return { stats, categories, featured, auctions }
  },
  ['home-data-v2'],
  { revalidate: 60, tags: ['home'] },
)
