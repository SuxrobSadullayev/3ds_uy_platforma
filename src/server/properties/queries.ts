import 'server-only'
import { and, asc, desc, eq, gte, ilike, inArray, isNotNull, lte, ne, or, sql, type SQL } from 'drizzle-orm'
import { cache } from 'react'
import type { SessionUser } from '@/lib/auth/session'
import { CATALOG_PAGE_SIZE, escapeLike, type CatalogFilters } from '@/lib/catalog/filters'
import { maskPhone, pricePerM2 } from '@/lib/catalog/pricing'
import type { CatalogItem, MapPoint } from '@/lib/catalog/types'
import { getDb, schema } from '@/lib/db'
import type { Property } from '@/lib/db/schema'
import { publicMediaUrl } from '@/lib/services/storage'

const p = schema.properties
const m = schema.propertyMedia

/** Price after an active discount; must match effectivePrice() in lib/catalog/pricing.ts. */
const effPrice = sql<number>`(case when ${p.discountPercent} > 0 and ${p.discountPercent} < 100 and (${p.discountUntil} is null or ${p.discountUntil} > now()) then round(${p.price} * (100 - ${p.discountPercent}) / 100.0)::bigint else ${p.price} end)`.mapWith(Number)
const isFeatured = sql<boolean>`coalesce(${p.featuredUntil} > now(), false)`
// Drizzle drops table prefixes in single-table selects, so correlated subqueries use explicit aliases.
const outerId = sql.raw('"properties"."id"')
const has3d = sql<boolean>`exists (select 1 from property_media pm where pm.property_id = ${outerId} and pm.kind = 'model3d')`
const has360 = sql<boolean>`(${p.tour360Url} is not null or exists (select 1 from property_media pm where pm.property_id = ${outerId} and pm.kind = 'panorama'))`
const coverKey = sql<string | null>`(select pm.storage_key from property_media pm where pm.property_id = ${outerId} and pm.kind = 'image' order by pm.sort_order, pm.created_at limit 1)`
const inAuction = sql<boolean>`exists (select 1 from auctions a where a.property_id = ${outerId} and a.status in ('scheduled', 'live'))`

function itemColumns(viewerId: string | null) {
  return {
    id: p.id,
    title: p.title,
    type: p.type,
    dealType: p.dealType,
    price: effPrice,
    originalPrice: p.price,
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
    coverKey,
    has3d,
    has360,
    r2oEnabled: p.r2oEnabled,
    mortgageAvailable: p.mortgageAvailable,
    installmentMonths: p.installmentMonths,
    featured: isFeatured,
    inAuction,
    isFavorite: viewerId
      ? sql<boolean | null>`exists (select 1 from favorites f where f.user_id = ${viewerId} and f.property_id = ${outerId})`
      : sql<boolean | null>`null`,
  }
}

function selectItems(viewerId: string | null) {
  return getDb().select(itemColumns(viewerId)).from(p).$dynamic()
}
type ItemRow = Awaited<ReturnType<typeof selectItems>>[number]

function toItem(r: ItemRow): CatalogItem {
  const discounted = r.price < r.originalPrice
  return {
    id: r.id,
    title: r.title,
    type: r.type,
    dealType: r.dealType,
    price: r.price,
    originalPrice: r.originalPrice,
    discountPercent: discounted ? r.discountPercent : null,
    discountUntil: discounted && r.discountUntil ? r.discountUntil.toISOString() : null,
    pricePerM2: pricePerM2(r.price, r.areaM2),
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
    coverUrl: r.coverKey ? publicMediaUrl(r.coverKey) : null,
    has3d: Boolean(r.has3d),
    has360: Boolean(r.has360),
    r2oEnabled: r.r2oEnabled,
    mortgageAvailable: r.mortgageAvailable,
    installmentMonths: r.installmentMonths,
    featured: Boolean(r.featured),
    inAuction: Boolean(r.inAuction),
    isFavorite: r.isFavorite === null ? null : Boolean(r.isFavorite),
  }
}

/** WHERE clause of the public catalog: only active listings, plus the user's filters. */
export function catalogWhere(f: CatalogFilters): SQL {
  const c: (SQL | undefined)[] = [eq(p.status, 'active')]
  if (f.dealType) c.push(eq(p.dealType, f.dealType))
  if (f.type) c.push(eq(p.type, f.type))
  if (f.region) c.push(eq(p.region, f.region))
  if (f.district) c.push(ilike(p.district, escapeLike(f.district)))
  if (f.priceMin !== undefined) c.push(sql`${effPrice} >= ${f.priceMin}`)
  if (f.priceMax !== undefined) c.push(sql`${effPrice} <= ${f.priceMax}`)
  if (f.areaMin !== undefined) c.push(gte(p.areaM2, f.areaMin))
  if (f.areaMax !== undefined) c.push(lte(p.areaM2, f.areaMax))
  if (f.rooms !== undefined) c.push(f.rooms >= 4 ? gte(p.rooms, 4) : eq(p.rooms, f.rooms))
  if (f.floorMin !== undefined) c.push(gte(p.floor, f.floorMin))
  if (f.floorMax !== undefined) c.push(lte(p.floor, f.floorMax))
  if (f.yearMin !== undefined) c.push(gte(p.yearBuilt, f.yearMin))
  if (f.mortgage) c.push(eq(p.mortgageAvailable, true))
  if (f.installment) c.push(sql`coalesce(${p.installmentMonths}, 0) > 0`)
  if (f.r2o) c.push(eq(p.r2oEnabled, true))
  if (f.has3d) c.push(has3d)
  if (f.q) {
    const like = `%${escapeLike(f.q)}%`
    c.push(or(ilike(p.title, like), ilike(p.address, like), ilike(p.district, like)))
  }
  return and(...c) as SQL
}

function catalogOrder(f: CatalogFilters): SQL[] {
  const byFeatured = desc(isFeatured)
  switch (f.sort) {
    case 'price_asc':
      return [byFeatured, asc(effPrice), asc(p.id)]
    case 'price_desc':
      return [byFeatured, desc(effPrice), asc(p.id)]
    case 'area_desc':
      return [byFeatured, desc(p.areaM2), asc(p.id)]
    case 'ppm_asc':
      return [byFeatured, sql`${effPrice} / nullif(${p.areaM2}, 0) asc nulls last`, asc(p.id)]
    default:
      return [byFeatured, sql`${p.publishedAt} desc nulls last`, desc(p.createdAt), asc(p.id)]
  }
}

export type CatalogPage = { items: CatalogItem[]; total: number; page: number; pageCount: number }

export async function searchCatalog(f: CatalogFilters, viewerId: string | null): Promise<CatalogPage> {
  const db = getDb()
  const where = catalogWhere(f)
  const page = f.page ?? 1
  const [rows, countRows] = await Promise.all([
    selectItems(viewerId)
      .where(where)
      .orderBy(...catalogOrder(f))
      .limit(CATALOG_PAGE_SIZE)
      .offset((page - 1) * CATALOG_PAGE_SIZE),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(p).where(where),
  ])
  const total = countRows[0]?.n ?? 0
  return { items: rows.map((r) => toItem(r)), total, page, pageCount: Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE)) }
}

// shortcut: map shows at most 500 matching listings (featured/newest first); switch to bbox queries + clustering if the catalog outgrows it
const MAP_LIMIT = 500

export async function catalogMapPoints(f: CatalogFilters): Promise<{ points: MapPoint[]; total: number; truncated: boolean }> {
  const db = getDb()
  const where = and(catalogWhere(f), isNotNull(p.lat), isNotNull(p.lng))
  const rows = await db
    .select({ id: p.id, title: p.title, price: effPrice, dealType: p.dealType, lat: p.lat, lng: p.lng, rooms: p.rooms, areaM2: p.areaM2 })
    .from(p)
    .where(where)
    .orderBy(...catalogOrder(f))
    .limit(MAP_LIMIT + 1)
  const points = rows.slice(0, MAP_LIMIT).map((r) => ({ ...r, lat: r.lat as number, lng: r.lng as number }))
  return { points, total: points.length, truncated: rows.length > MAP_LIMIT }
}

/** Active listings by id, in the given order (compare page). */
export async function getCatalogItems(ids: string[], viewerId: string | null): Promise<CatalogItem[]> {
  if (ids.length === 0) return []
  const rows = await selectItems(viewerId).where(and(inArray(p.id, ids), eq(p.status, 'active')))
  const items = rows.map((r) => toItem(r))
  return ids.map((id) => items.find((i) => i.id === id)).filter((i): i is CatalogItem => i !== undefined)
}

export async function listFavoriteItems(userId: string): Promise<{ items: CatalogItem[]; hiddenCount: number }> {
  const db = getDb()
  const favs = await db
    .select({ propertyId: schema.favorites.propertyId })
    .from(schema.favorites)
    .where(eq(schema.favorites.userId, userId))
    .orderBy(desc(schema.favorites.createdAt))
  const ids = favs.map((f) => f.propertyId)
  if (ids.length === 0) return { items: [], hiddenCount: 0 }
  const rows = await selectItems(userId).where(and(inArray(p.id, ids), eq(p.status, 'active')))
  const items = rows.map((r) => toItem(r))
  const ordered = ids.map((id) => items.find((i) => i.id === id)).filter((i): i is CatalogItem => i !== undefined)
  return { items: ordered, hiddenCount: ids.length - ordered.length }
}

async function similarItems(prop: Property, viewerId: string | null): Promise<CatalogItem[]> {
  const rows = await selectItems(viewerId)
    .where(
      and(
        eq(p.status, 'active'),
        ne(p.id, prop.id),
        eq(p.type, prop.type),
        eq(p.dealType, prop.dealType),
        eq(p.region, prop.region),
        eq(p.district, prop.district),
        sql`${effPrice} between ${Math.floor(prop.price * 0.75)} and ${Math.ceil(prop.price * 1.25)}`,
      ),
    )
    .orderBy(desc(isFeatured), sql`abs(${effPrice} - ${prop.price})`)
    .limit(4)
  return rows.map((r) => toItem(r))
}

export type PropertyMediaItem = {
  id: string
  kind: 'image' | 'video' | 'model3d' | 'panorama' | 'floorplan'
  url: string
  mimeType: string
  annotations: { label: string; x: number; y: number; z: number; note?: string }[]
}

export type PropertyPageData = {
  property: Property
  item: CatalogItem
  media: PropertyMediaItem[]
  priceHistory: { at: string; price: number }[]
  seller: {
    id: string
    name: string
    organizationName: string | null
    organizationVerified: boolean
    /** full number for signed-in viewers, masked for guests, null when unknown */
    phone: string | null
    phoneMasked: boolean
  }
  auction: { id: string; status: 'scheduled' | 'live' } | null
  similar: CatalogItem[]
  viewer: { id: string; isOwner: boolean; canManage: boolean } | null
}

/**
 * Everything the property page needs. Non-active listings are visible only to their owner and admins.
 * Returns null when missing or hidden (the page then calls notFound()).
 */
export const getPropertyForPage = cache(async (id: string, viewer: SessionUser | null): Promise<PropertyPageData | null> => {
  const db = getDb()
  const rows = await db
    .select({
      columns: itemColumns(viewer?.id ?? null),
      property: p,
      sellerName: schema.users.fullName,
      sellerPhone: schema.users.phone,
      orgName: schema.organizations.name,
      orgPhone: schema.organizations.phone,
      orgStatus: schema.organizations.status,
    })
    .from(p)
    .innerJoin(schema.users, eq(schema.users.id, p.ownerId))
    .leftJoin(schema.organizations, eq(schema.organizations.id, p.organizationId))
    .where(eq(p.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) return null
  const prop = row.property
  const isOwner = viewer?.id === prop.ownerId
  const isAdmin = viewer?.role === 'super_admin'
  if (prop.status !== 'active' && !isOwner && !isAdmin) return null

  const [mediaRows, history, auctionRows, similar] = await Promise.all([
    db.select().from(m).where(eq(m.propertyId, id)).orderBy(asc(m.sortOrder), asc(m.createdAt)),
    db
      .select({ at: schema.priceHistory.recordedAt, price: schema.priceHistory.price })
      .from(schema.priceHistory)
      .where(eq(schema.priceHistory.propertyId, id))
      .orderBy(desc(schema.priceHistory.recordedAt))
      .limit(120),
    db
      .select({ id: schema.auctions.id, status: schema.auctions.status })
      .from(schema.auctions)
      .where(and(eq(schema.auctions.propertyId, id), inArray(schema.auctions.status, ['scheduled', 'live'])))
      .orderBy(desc(schema.auctions.startsAt))
      .limit(1),
    prop.status === 'active' ? similarItems(prop, viewer?.id ?? null) : Promise.resolve([]),
  ])

  const phone = row.sellerPhone ?? row.orgPhone ?? null
  const auction = auctionRows[0]
  return {
    property: prop,
    item: toItem(row.columns),
    media: mediaRows.map((r) => ({
      id: r.id,
      kind: r.kind,
      url: publicMediaUrl(r.storageKey),
      mimeType: r.mimeType,
      annotations: Array.isArray(r.annotations) ? r.annotations : [],
    })),
    priceHistory: history.reverse().map((h) => ({ at: h.at.toISOString(), price: h.price })),
    seller: {
      id: prop.ownerId,
      name: row.sellerName,
      organizationName: row.orgName,
      organizationVerified: row.orgStatus === 'active',
      phone: phone ? (viewer ? phone : maskPhone(phone)) : null,
      phoneMasked: Boolean(phone) && !viewer,
    },
    auction: auction && (auction.status === 'scheduled' || auction.status === 'live') ? { id: auction.id, status: auction.status } : null,
    similar,
    viewer: viewer ? { id: viewer.id, isOwner, canManage: isOwner || isAdmin } : null,
  }
})
