import { outer } from '@/lib/db/sql'
import 'server-only'
import { and, asc, count, desc, eq, gte, inArray, lt, sql, sum } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'
import { publicMediaUrl } from '@/lib/services/storage'

const P = schema.properties
type Status = (typeof schema.propertyStatus.enumValues)[number]

/** First image of a listing (lowest sortOrder), as a correlated subquery. */
const coverKey = sql<string | null>`(
  select ${schema.propertyMedia.storageKey} from ${schema.propertyMedia}
  where ${schema.propertyMedia.propertyId} = ${outer(P.id)} and ${schema.propertyMedia.kind} = 'image'
  order by ${schema.propertyMedia.sortOrder} asc, ${schema.propertyMedia.createdAt} asc limit 1
)`

export async function getDashboard(userId: string) {
  const db = getDb()
  const now = new Date()
  const weekAhead = new Date(now.getTime() + 7 * 24 * 3600 * 1000)
  const monthAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000)

  const [byStatus, views, appointmentsWeek, inquiries, deals, recent, upcoming] = await Promise.all([
    db.select({ status: P.status, n: count() }).from(P).where(eq(P.ownerId, userId)).groupBy(P.status),
    db.select({ total: sum(P.viewsCount) }).from(P).where(eq(P.ownerId, userId)),
    db
      .select({ n: count() })
      .from(schema.appointments)
      .innerJoin(P, eq(P.id, schema.appointments.propertyId))
      .where(
        and(
          eq(schema.appointments.hostId, userId),
          inArray(schema.appointments.status, ['requested', 'confirmed']),
          gte(schema.appointments.scheduledAt, now),
          lt(schema.appointments.scheduledAt, weekAhead),
        ),
      ),
    db
      .select({ n: count() })
      .from(schema.propertyEvents)
      .innerJoin(P, eq(P.id, schema.propertyEvents.propertyId))
      .where(and(eq(P.ownerId, userId), eq(schema.propertyEvents.kind, 'inquiry'), gte(schema.propertyEvents.createdAt, monthAgo))),
    db.select({ status: schema.deals.status, n: count() }).from(schema.deals).where(eq(schema.deals.sellerId, userId)).groupBy(schema.deals.status),
    db
      .select({ id: P.id, title: P.title, status: P.status, price: P.price, dealType: P.dealType, viewsCount: P.viewsCount, updatedAt: P.updatedAt, cover: coverKey })
      .from(P)
      .where(eq(P.ownerId, userId))
      .orderBy(desc(P.updatedAt))
      .limit(5),
    listAppointments(userId, { upcomingOnly: true, limit: 5 }),
  ])

  const statusCount = (s: Status) => byStatus.find((r) => r.status === s)?.n ?? 0
  return {
    active: statusCount('active'),
    pending: statusCount('pending'),
    sold: statusCount('sold'),
    views: Number(views[0]?.total ?? 0),
    appointmentsWeek: appointmentsWeek[0]?.n ?? 0,
    inquiries30d: inquiries[0]?.n ?? 0,
    deals: deals.filter((d) => d.status !== 'cancelled').reduce((a, d) => a + d.n, 0),
    dealsCompleted: deals.find((d) => d.status === 'completed')?.n ?? 0,
    recent: recent.map((r) => ({ ...r, cover: r.cover ? publicMediaUrl(r.cover) : null })),
    upcoming,
  }
}

export async function listListings(userId: string, status?: Status) {
  const rows = await getDb()
    .select({
      id: P.id,
      title: P.title,
      type: P.type,
      dealType: P.dealType,
      status: P.status,
      price: P.price,
      region: P.region,
      district: P.district,
      viewsCount: P.viewsCount,
      featuredUntil: P.featuredUntil,
      featured: sql<boolean>`coalesce(${P.featuredUntil} > now(), false)`,
      moderationNote: P.moderationNote,
      updatedAt: P.updatedAt,
      cover: coverKey,
    })
    .from(P)
    .where(status ? and(eq(P.ownerId, userId), eq(P.status, status)) : eq(P.ownerId, userId))
    .orderBy(desc(P.updatedAt))
    .limit(500)
  return rows.map((r) => ({ ...r, cover: r.cover ? publicMediaUrl(r.cover) : null }))
}

export type ListingRow = Awaited<ReturnType<typeof listListings>>[number]

export async function getListingForEdit(userId: string, id: string) {
  const db = getDb()
  const [property] = await db.select().from(P).where(and(eq(P.id, id), eq(P.ownerId, userId))).limit(1)
  if (!property) return null
  const media = await db
    .select()
    .from(schema.propertyMedia)
    .where(eq(schema.propertyMedia.propertyId, id))
    .orderBy(asc(schema.propertyMedia.sortOrder), asc(schema.propertyMedia.createdAt))
  return {
    property,
    media: media.map((m) => ({
      id: m.id,
      kind: m.kind,
      url: publicMediaUrl(m.storageKey),
      mimeType: m.mimeType,
      sizeBytes: m.sizeBytes,
      sortOrder: m.sortOrder,
      annotations: m.annotations,
    })),
  }
}

export async function listAppointments(userId: string, opts: { upcomingOnly?: boolean; limit?: number } = {}) {
  const A = schema.appointments
  // hostId is what respondAppointment authorizes against.
  const conds = [eq(A.hostId, userId)]
  if (opts.upcomingOnly) conds.push(gte(A.scheduledAt, new Date()), inArray(A.status, ['requested', 'confirmed']))
  return getDb()
    .select({
      id: A.id,
      scheduledAt: A.scheduledAt,
      status: A.status,
      note: A.note,
      propertyId: P.id,
      propertyTitle: P.title,
      requesterName: schema.users.fullName,
      requesterPhone: schema.users.phone,
    })
    .from(A)
    .innerJoin(P, eq(P.id, A.propertyId))
    .innerJoin(schema.users, eq(schema.users.id, A.requesterId))
    .where(and(...conds))
    .orderBy(opts.upcomingOnly ? asc(A.scheduledAt) : desc(A.scheduledAt))
    .limit(opts.limit ?? 200)
}

export type AppointmentRow = Awaited<ReturnType<typeof listAppointments>>[number]

/** Active listings for the premium purchase list. */
export async function listPremiumCandidates(userId: string) {
  return getDb()
    .select({ id: P.id, title: P.title, featuredUntil: P.featuredUntil, featured: sql<boolean>`coalesce(${P.featuredUntil} > now(), false)` })
    .from(P)
    .where(and(eq(P.ownerId, userId), eq(P.status, 'active')))
    .orderBy(asc(P.title))
}

/** Listings of the organization occupying plan slots. */
export async function countOccupiedSlots(organizationId: string): Promise<number> {
  const [row] = await getDb()
    .select({ n: count() })
    .from(P)
    .where(and(eq(P.organizationId, organizationId), inArray(P.status, ['active', 'pending'])))
  return row?.n ?? 0
}
