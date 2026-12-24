import 'server-only'
import { and, desc, eq, gt, gte, inArray, ne, or, sql, type SQL } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'
import {
  buildProfile,
  districtKey,
  hasSignal,
  rankCandidates,
  topKeys,
  WINDOW_DAYS,
  type MatchEvent,
  type MatchProfile,
  type MatchReason,
  type SearchPreference,
} from '@/lib/match/score'
import { searchPreferenceFromFilters } from './filters'

const p = schema.properties

/** Columns AI Match scores on. Cards are rendered from getCatalogItems() of the catalog module. */
export const matchColumns = {
  id: p.id,
  title: p.title,
  type: p.type,
  dealType: p.dealType,
  region: p.region,
  district: p.district,
  price: p.price,
  rooms: p.rooms,
  areaM2: p.areaM2,
  featuredUntil: p.featuredUntil,
}

export type RecommendationReason = MatchReason | { code: 'featured' } | { code: 'popular'; district: string } | { code: 'new' }
export type Recommendation = { id: string; score: number | null; reasons: RecommendationReason[] }

const MAX_EVENTS = 500
const MAX_CANDIDATES = 400

export async function getMatchProfile(userId: string, now = new Date()): Promise<MatchProfile> {
  const db = getDb()
  const since = new Date(now.getTime() - WINDOW_DAYS * 86_400_000)
  const [events, searches] = await Promise.all([
    db
      .select({
        kind: schema.propertyEvents.kind,
        createdAt: schema.propertyEvents.createdAt,
        id: p.id,
        type: p.type,
        dealType: p.dealType,
        region: p.region,
        district: p.district,
        price: p.price,
        rooms: p.rooms,
        areaM2: p.areaM2,
      })
      .from(schema.propertyEvents)
      .innerJoin(p, eq(schema.propertyEvents.propertyId, p.id))
      .where(and(eq(schema.propertyEvents.userId, userId), gte(schema.propertyEvents.createdAt, since)))
      .orderBy(desc(schema.propertyEvents.createdAt))
      .limit(MAX_EVENTS),
    db.select({ filters: schema.savedSearches.filters }).from(schema.savedSearches).where(eq(schema.savedSearches.userId, userId)).limit(50),
  ])
  const matchEvents: MatchEvent[] = events.map(({ kind, createdAt, ...property }) => ({ kind, createdAt, property }))
  const prefs: SearchPreference[] = searches.map((s) => searchPreferenceFromFilters(s.filters))
  return buildProfile(matchEvents, prefs, now)
}

/** AI Match: SQL prefilter to a bounded candidate set, then explainable scoring in JS. */
export async function getRecommendations(
  userId: string,
  limit = 12,
  opts: { excludeFavorited?: boolean } = {},
): Promise<{ items: Recommendation[]; coldStart: boolean }> {
  const profile = await getMatchProfile(userId)
  if (!hasSignal(profile)) return { items: await coldStart(userId, limit), coldStart: true }

  const excludeFavorited = opts.excludeFavorited ?? true
  const relevance: SQL[] = []
  const districts = topKeys(profile.districts, 5)
  if (districts.length) relevance.push(inArray(sql`${p.region} || '|' || ${p.district}`, districts))
  const regions = topKeys(profile.regions, 3)
  if (regions.length) relevance.push(inArray(p.region, regions))
  const types = topKeys(profile.types, 3) as (typeof p.type.enumValues)[number][]
  if (types.length) relevance.push(inArray(p.type, types))
  if (profile.price) {
    relevance.push(sql`${p.price} between ${Math.floor(profile.price.low * 0.5)} and ${Math.ceil(profile.price.high * 1.5)}`)
  }
  const dealTypes = topKeys(profile.dealTypes, 2) as (typeof p.dealType.enumValues)[number][]

  const candidates = await getDb()
    .select(matchColumns)
    .from(p)
    .where(
      and(
        eq(p.status, 'active'),
        ne(p.ownerId, userId),
        dealTypes.length ? inArray(p.dealType, dealTypes) : undefined,
        relevance.length ? or(...relevance) : undefined,
        excludeFavorited
          ? sql`not exists (select 1 from ${schema.favorites} f where f.property_id = ${p.id} and f.user_id = ${userId})`
          : undefined,
      ),
    )
    .orderBy(sql`${p.publishedAt} desc nulls last`)
    .limit(MAX_CANDIDATES)

  const ranked = rankCandidates(profile, candidates, limit)
  if (ranked.length === 0) return { items: await coldStart(userId, limit), coldStart: true }
  return { items: ranked.map((r) => ({ id: r.property.id, score: r.score, reasons: r.reasons })), coldStart: false }
}

/** Cold start: featured first, then newest listings in the districts most viewed platform-wide in the last 30 days. */
async function coldStart(userId: string, limit: number): Promise<Recommendation[]> {
  const db = getDb()
  const since = new Date(Date.now() - 30 * 86_400_000)
  const popular = await db
    .select({ region: p.region, district: p.district, n: sql<number>`count(*)::int` })
    .from(schema.propertyEvents)
    .innerJoin(p, eq(schema.propertyEvents.propertyId, p.id))
    .where(gte(schema.propertyEvents.createdAt, since))
    .groupBy(p.region, p.district)
    .orderBy(sql`count(*) desc`)
    .limit(5)
  const keys = popular.map((r) => districtKey(r.region, r.district))
  const inPopular = keys.length ? sql<boolean>`${inArray(sql`${p.region} || '|' || ${p.district}`, keys)}` : sql<boolean>`false`
  const now = new Date()

  const rows = await db
    .select({ ...matchColumns, isPopular: inPopular })
    .from(p)
    .where(and(eq(p.status, 'active'), ne(p.ownerId, userId)))
    .orderBy(sql`(${p.featuredUntil} > now()) desc nulls last`, sql`${inPopular} desc`, sql`${p.publishedAt} desc nulls last`)
    .limit(limit)

  return rows.map((r) => {
    const reasons: RecommendationReason[] = []
    if (r.featuredUntil && r.featuredUntil > now) reasons.push({ code: 'featured' })
    if (r.isPopular) reasons.push({ code: 'popular', district: r.district })
    if (reasons.length === 0) reasons.push({ code: 'new' })
    return { id: r.id, score: null, reasons }
  })
}

/** Ids of recently viewed active listings, most recent first. */
export async function getRecentViewIds(userId: string, limit = 6): Promise<string[]> {
  const rows = await getDb()
    .select({ id: p.id })
    .from(schema.propertyEvents)
    .innerJoin(p, eq(schema.propertyEvents.propertyId, p.id))
    .where(and(eq(schema.propertyEvents.userId, userId), eq(schema.propertyEvents.kind, 'view'), eq(p.status, 'active')))
    .groupBy(p.id)
    .orderBy(sql`max(${schema.propertyEvents.createdAt}) desc`)
    .limit(limit)
  return rows.map((r) => r.id)
}

const appointmentColumns = {
  id: schema.appointments.id,
  scheduledAt: schema.appointments.scheduledAt,
  status: schema.appointments.status,
  note: schema.appointments.note,
  createdAt: schema.appointments.createdAt,
  propertyId: p.id,
  propertyTitle: p.title,
  propertyDistrict: p.district,
  propertyRegion: p.region,
  hostName: schema.users.fullName,
}

export type AppointmentRow = {
  id: string
  scheduledAt: Date
  status: (typeof schema.appointmentStatus.enumValues)[number]
  note: string | null
  createdAt: Date
  propertyId: string
  propertyTitle: string
  propertyDistrict: string
  propertyRegion: string
  hostName: string
}

export async function getUpcomingAppointments(userId: string, limit = 5): Promise<AppointmentRow[]> {
  return getDb()
    .select(appointmentColumns)
    .from(schema.appointments)
    .innerJoin(p, eq(schema.appointments.propertyId, p.id))
    .innerJoin(schema.users, eq(schema.appointments.hostId, schema.users.id))
    .where(
      and(
        eq(schema.appointments.requesterId, userId),
        gt(schema.appointments.scheduledAt, new Date()),
        inArray(schema.appointments.status, ['requested', 'confirmed']),
      ),
    )
    .orderBy(schema.appointments.scheduledAt)
    .limit(limit)
}

/** All of the user's viewing requests: upcoming (soonest first) and the rest (newest first). */
export async function listMyAppointments(userId: string): Promise<{ upcoming: AppointmentRow[]; past: AppointmentRow[] }> {
  const rows = await getDb()
    .select(appointmentColumns)
    .from(schema.appointments)
    .innerJoin(p, eq(schema.appointments.propertyId, p.id))
    .innerJoin(schema.users, eq(schema.appointments.hostId, schema.users.id))
    .where(eq(schema.appointments.requesterId, userId))
    .orderBy(desc(schema.appointments.scheduledAt))
    .limit(200)
  const now = Date.now()
  const isUpcoming = (r: AppointmentRow) => (r.status === 'requested' || r.status === 'confirmed') && r.scheduledAt.getTime() > now
  return { upcoming: rows.filter(isUpcoming).reverse(), past: rows.filter((r) => !isUpcoming(r)) }
}

export type SavedSearchRow = typeof schema.savedSearches.$inferSelect

export async function listSavedSearches(userId: string): Promise<SavedSearchRow[]> {
  return getDb()
    .select()
    .from(schema.savedSearches)
    .where(eq(schema.savedSearches.userId, userId))
    .orderBy(desc(schema.savedSearches.createdAt))
}

export async function countFavorites(userId: string): Promise<number> {
  const [row] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.favorites)
    .innerJoin(p, eq(schema.favorites.propertyId, p.id))
    .where(and(eq(schema.favorites.userId, userId), eq(p.status, 'active')))
  return row?.n ?? 0
}
