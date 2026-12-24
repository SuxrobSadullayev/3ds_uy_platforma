import 'server-only'
import { and, desc, eq, sql } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'
import { holdingDetails } from '@/lib/db/schema-investor'
import { percentChange } from '@/lib/avm/model'
import { districtMedianPpm2, estimate, estimateForProperty } from '@/server/avm/service'

const h = schema.holdings
const p = schema.properties

export type HoldingRow = typeof h.$inferSelect & { details: typeof holdingDetails.$inferSelect | null }

export async function getHolding(investorId: string, id: string): Promise<HoldingRow | null> {
  const [row] = await getDb()
    .select({ holding: h, details: holdingDetails })
    .from(h)
    .leftJoin(holdingDetails, eq(holdingDetails.holdingId, h.id))
    .where(and(eq(h.id, id), eq(h.investorId, investorId)))
    .limit(1)
  return row ? { ...row.holding, details: row.details } : null
}

export type ValuedHolding = HoldingRow & {
  cost: number
  /** AVM estimate of the whole property × share, null when it could not be valued */
  currentValue: number | null
  growthPercent: number | null
  confidence: number | null
}

/** Market value of a holding's whole property (null when the AVM has too little data). */
async function valueOf(row: HoldingRow): Promise<{ value: number; confidence: number } | null> {
  if (row.propertyId) {
    const r = await estimateForProperty(row.propertyId)
    return r.ok ? { value: r.estimate, confidence: r.confidence } : null
  }
  if (!row.details) return null
  const r = await estimate({ ...row.details, region: row.region, district: row.district, areaM2: row.areaM2 })
  return r.ok ? { value: r.estimate, confidence: r.confidence } : null
}

export async function getPortfolio(investorId: string): Promise<{
  holdings: ValuedHolding[]
  totalCost: number
  totalValue: number
  valuedCost: number
  unvalued: number
}> {
  const rows = await getDb()
    .select({ holding: h, details: holdingDetails })
    .from(h)
    .leftJoin(holdingDetails, eq(holdingDetails.holdingId, h.id))
    .where(eq(h.investorId, investorId))
    .orderBy(desc(h.purchaseDate))
    .limit(200)
  const holdings = await Promise.all(
    rows.map(async ({ holding, details }): Promise<ValuedHolding> => {
      const row = { ...holding, details }
      const cost = holding.purchasePrice + holding.expenses
      const v = await valueOf(row)
      const currentValue = v ? Math.round((v.value * holding.sharePercent) / 100) : null
      return { ...row, cost, currentValue, growthPercent: currentValue === null ? null : percentChange(cost, currentValue), confidence: v?.confidence ?? null }
    }),
  )
  const valued = holdings.filter((x) => x.currentValue !== null)
  return {
    holdings,
    totalCost: holdings.reduce((s, x) => s + x.cost, 0),
    totalValue: valued.reduce((s, x) => s + (x.currentValue ?? 0), 0),
    valuedCost: valued.reduce((s, x) => s + x.cost, 0),
    unvalued: holdings.length - valued.length,
  }
}

/** Properties the investor bought on the platform (completed deals), for linking a holding. */
export async function purchasedProperties(investorId: string): Promise<{ id: string; title: string }[]> {
  return getDb()
    .selectDistinct({ id: p.id, title: p.title })
    .from(schema.deals)
    .innerJoin(p, eq(p.id, schema.deals.propertyId))
    .where(and(eq(schema.deals.buyerId, investorId), eq(schema.deals.status, 'completed')))
    .limit(100)
}

export type WatchItem = typeof schema.watchlist.$inferSelect & {
  propertyTitle: string | null
  currentValue: number | null
  changePercent: number | null
}

/** Current value a watchlist item is compared against: listing price, or district median price per m². */
export async function currentWatchValue(item: { propertyId: string | null; region: string | null; district: string | null }): Promise<number | null> {
  if (item.propertyId) {
    const [row] = await getDb().select({ price: p.price, status: p.status }).from(p).where(eq(p.id, item.propertyId)).limit(1)
    return row && (row.status === 'active' || row.status === 'sold') ? row.price : null
  }
  if (item.region && item.district) return districtMedianPpm2(item.region, item.district)
  return null
}

export async function getWatchlist(userId: string): Promise<WatchItem[]> {
  const rows = await getDb()
    .select({ item: schema.watchlist, propertyTitle: p.title })
    .from(schema.watchlist)
    .leftJoin(p, eq(p.id, schema.watchlist.propertyId))
    .where(eq(schema.watchlist.userId, userId))
    .orderBy(desc(schema.watchlist.createdAt))
    .limit(100)
  return Promise.all(
    rows.map(async ({ item, propertyTitle }) => {
      const currentValue = await currentWatchValue(item)
      return { ...item, propertyTitle, currentValue, changePercent: currentValue === null ? null : percentChange(item.baselineValue, currentValue) }
    }),
  )
}

export async function favoriteProperties(userId: string): Promise<{ id: string; title: string }[]> {
  return getDb()
    .select({ id: p.id, title: p.title })
    .from(schema.favorites)
    .innerJoin(p, eq(p.id, schema.favorites.propertyId))
    .where(and(eq(schema.favorites.userId, userId), eq(p.status, 'active')))
    .orderBy(desc(schema.favorites.createdAt))
    .limit(100)
}

export async function openOfferings() {
  return getDb()
    .select({ offering: schema.fractionalOfferings, title: p.title, district: p.district, region: p.region, areaM2: p.areaM2 })
    .from(schema.fractionalOfferings)
    .innerJoin(p, eq(p.id, schema.fractionalOfferings.propertyId))
    .where(eq(schema.fractionalOfferings.status, 'open'))
    .orderBy(desc(schema.fractionalOfferings.createdAt))
    .limit(100)
}

export async function myShares(investorId: string) {
  return getDb()
    .select({
      shares: schema.fractionalShares.shares,
      offering: schema.fractionalOfferings,
      title: p.title,
      propertyId: p.id,
    })
    .from(schema.fractionalShares)
    .innerJoin(schema.fractionalOfferings, eq(schema.fractionalOfferings.id, schema.fractionalShares.offeringId))
    .innerJoin(p, eq(p.id, schema.fractionalOfferings.propertyId))
    .where(eq(schema.fractionalShares.investorId, investorId))
    .orderBy(desc(schema.fractionalShares.createdAt))
}

export async function offerableProperties(): Promise<{ id: string; title: string; price: number }[]> {
  return getDb()
    .select({ id: p.id, title: p.title, price: p.price })
    .from(p)
    .where(and(eq(p.status, 'active'), eq(p.dealType, 'sale'), sql`not exists (select 1 from fractional_offerings f where f.property_id = ${p.id} and f.status = 'open')`))
    .orderBy(desc(p.createdAt))
    .limit(300)
}
