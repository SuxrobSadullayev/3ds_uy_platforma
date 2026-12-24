import 'server-only'
import { and, count, desc, eq, inArray, ne, sql, type SQL } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'
import type { PropertyType } from '@/lib/db/schema'
import { buildDistrictStats, lastMonths, type DistrictStats, type MonthlyRow } from '@/lib/avm/market'
import { estimateValue, median, type AvmResult, type AvmScope, type Comparable, type Subject } from '@/lib/avm/model'

const p = schema.properties
const CANDIDATE_LIMIT = 400

export type AvmInput = Subject & { type: PropertyType; region: string; district: string; excludeId?: string }

export type ComparableCard = { id: string; title: string; district: string; areaM2: number; rooms: number; price: number; status: string }

async function candidates(input: AvmInput, scope: AvmScope): Promise<Comparable[]> {
  const where: SQL[] = [eq(p.type, input.type), eq(p.dealType, 'sale'), inArray(p.status, ['active', 'sold'])]
  if (input.excludeId) where.push(ne(p.id, input.excludeId))
  if (scope !== 'national') where.push(eq(p.region, input.region))
  if (scope === 'district') where.push(eq(p.district, input.district))
  return getDb()
    .select({ id: p.id, price: p.price, areaM2: p.areaM2, rooms: p.rooms, floor: p.floor, totalFloors: p.totalFloors, yearBuilt: p.yearBuilt, lat: p.lat, lng: p.lng })
    .from(p)
    .where(and(...where))
    .orderBy(desc(p.updatedAt))
    .limit(CANDIDATE_LIMIT)
}

/** Comparable-sales valuation with district → region → national fallback. Never invents a value. */
export async function estimate(input: AvmInput): Promise<AvmResult> {
  let last: AvmResult = { ok: false, reason: 'not_enough_data', sampleSize: 0 }
  let districtSample: Comparable[] | undefined
  for (const scope of ['district', 'region', 'national'] as const) {
    const comps = await candidates(input, scope)
    if (scope === 'district') districtSample = comps
    const result = estimateValue(input, comps, { scope, regressionSample: scope === 'district' ? comps : districtSample })
    if (result.ok) return result
    last = result
  }
  return last
}

/** Valuation of an existing platform property (used by other modules, e.g. property page, holdings). */
export async function estimateForProperty(propertyId: string): Promise<AvmResult & { propertyId: string }> {
  const [row] = await getDb().select().from(p).where(eq(p.id, propertyId)).limit(1)
  if (!row) return { ok: false, reason: 'not_enough_data', sampleSize: 0, propertyId }
  const result = await estimate({ ...row, excludeId: row.id })
  return { ...result, propertyId }
}

export async function comparableCards(ids: string[]): Promise<ComparableCard[]> {
  if (ids.length === 0) return []
  const rows = await getDb()
    .select({ id: p.id, title: p.title, district: p.district, areaM2: p.areaM2, rooms: p.rooms, price: p.price, status: p.status })
    .from(p)
    .where(inArray(p.id, ids))
  const order = new Map(ids.map((id, i) => [id, i]))
  return rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
}

/** Current median sale price per m² of active/sold listings in a district (any type); null without data. */
export async function districtMedianPpm2(region: string, district: string): Promise<number | null> {
  const rows = await getDb()
    .select({ price: p.price, area: p.areaM2 })
    .from(p)
    .where(and(eq(p.region, region), eq(p.district, district), eq(p.dealType, 'sale'), inArray(p.status, ['active', 'sold'])))
    .orderBy(desc(p.updatedAt))
    .limit(1000)
  const values = rows.filter((r) => r.area > 0).map((r) => r.price / r.area)
  return values.length > 0 ? Math.round(median(values)) : null
}

/**
 * Monthly median sale price per m² by district for the last 12 months, using price history plus each
 * listing's initial price at publication.
 */
export async function marketStats(opts: { type: PropertyType; region?: string; months?: number }): Promise<{ months: string[]; districts: DistrictStats[] }> {
  const months = lastMonths(new Date(), opts.months ?? 12)
  const since = `${months[0]}-01`
  const regionFilter = opts.region ? sql`and p.region = ${opts.region}` : sql``
  // shortcut: a listing's publication price and its first price_history row may both count; medians are robust to that.
  const result = await getDb().execute<{ region: string; district: string; month: string; median: number; samples: number }>(sql`
    with pts as (
      select p.id, p.region, p.district, ph.price::float8 / p.area_m2::float8 as ppm2, ph.recorded_at as at
      from price_history ph
      join properties p on p.id = ph.property_id
      where p.deal_type = 'sale' and p.type = ${opts.type} and p.status in ('active', 'sold') and p.area_m2 > 0
        and ph.recorded_at >= ${since}::date ${regionFilter}
      union all
      select p.id, p.region, p.district, p.price::float8 / p.area_m2::float8, coalesce(p.published_at, p.created_at)
      from properties p
      where p.deal_type = 'sale' and p.type = ${opts.type} and p.status in ('active', 'sold') and p.area_m2 > 0
        and coalesce(p.published_at, p.created_at) >= ${since}::date ${regionFilter}
    )
    select region, district,
      to_char(date_trunc('month', at at time zone 'Asia/Tashkent'), 'YYYY-MM') as month,
      percentile_cont(0.5) within group (order by ppm2)::float8 as median,
      count(distinct id)::int as samples
    from pts
    group by 1, 2, 3
  `)
  const rows: MonthlyRow[] = result.rows.map((r) => ({ region: r.region, district: r.district, month: r.month, medianPpm2: Math.round(Number(r.median)), samples: Number(r.samples) }))
  const where: SQL[] = [eq(p.type, opts.type), eq(p.dealType, 'sale'), eq(p.status, 'active')]
  if (opts.region) where.push(eq(p.region, opts.region))
  const listings = await getDb()
    .select({ region: p.region, district: p.district, count: count() })
    .from(p)
    .where(and(...where))
    .groupBy(p.region, p.district)
  return { months, districts: buildDistrictStats(rows, months, listings) }
}

/** Known (region, district) pairs, for district pickers. */
export async function knownDistricts(): Promise<{ region: string; district: string }[]> {
  return getDb().selectDistinct({ region: p.region, district: p.district }).from(p).orderBy(p.region, p.district).limit(2000)
}
