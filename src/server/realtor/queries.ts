import 'server-only'
import { and, asc, count, desc, eq, gte, ilike, inArray, lt, ne, or, sql, sum } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'

const { crmClients, crmInteractions, realtorAssignments, properties, deals, appointments, users, propertyEvents } = schema

export type ClientStatus = (typeof schema.crmClientStatus.enumValues)[number]
export type InteractionKind = (typeof schema.crmInteractionKind.enumValues)[number]

export async function listClients(realtorId: string, filter: { status?: ClientStatus; q?: string }) {
  const conds = [eq(crmClients.realtorId, realtorId)]
  if (filter.status) conds.push(eq(crmClients.status, filter.status))
  if (filter.q) {
    const like = `%${filter.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    const cond = or(ilike(crmClients.fullName, like), ilike(crmClients.phone, like), ilike(crmClients.email, like))
    if (cond) conds.push(cond)
  }
  return getDb()
    .select()
    .from(crmClients)
    .where(and(...conds))
    .orderBy(desc(crmClients.updatedAt))
    .limit(500)
}

export async function getClient(realtorId: string, id: string) {
  const db = getDb()
  const [client] = await db
    .select()
    .from(crmClients)
    .where(and(eq(crmClients.id, id), eq(crmClients.realtorId, realtorId)))
    .limit(1)
  if (!client) return null
  const interactions = await db
    .select()
    .from(crmInteractions)
    .where(and(eq(crmInteractions.clientId, id), eq(crmInteractions.realtorId, realtorId)))
    .orderBy(desc(crmInteractions.scheduledAt))
  return { client, interactions }
}

export type CalendarItem = {
  id: string
  source: 'crm' | 'appointment'
  at: Date
  kind: InteractionKind | 'appointment'
  title: string
  note: string | null
  done: boolean
  href: string
}

export async function calendarItems(realtorId: string, start: Date, end: Date): Promise<CalendarItem[]> {
  const db = getDb()
  const [crm, appts] = await Promise.all([
    db
      .select({
        id: crmInteractions.id,
        at: crmInteractions.scheduledAt,
        kind: crmInteractions.kind,
        note: crmInteractions.note,
        done: crmInteractions.done,
        clientId: crmClients.id,
        clientName: crmClients.fullName,
      })
      .from(crmInteractions)
      .innerJoin(crmClients, eq(crmClients.id, crmInteractions.clientId))
      .where(and(eq(crmInteractions.realtorId, realtorId), gte(crmInteractions.scheduledAt, start), lt(crmInteractions.scheduledAt, end))),
    db
      .select({
        id: appointments.id,
        at: appointments.scheduledAt,
        status: appointments.status,
        note: appointments.note,
        propertyId: properties.id,
        propertyTitle: properties.title,
        requesterName: users.fullName,
      })
      .from(appointments)
      .innerJoin(properties, eq(properties.id, appointments.propertyId))
      .innerJoin(users, eq(users.id, appointments.requesterId))
      .where(and(eq(appointments.hostId, realtorId), ne(appointments.status, 'cancelled'), gte(appointments.scheduledAt, start), lt(appointments.scheduledAt, end))),
  ])
  const items: CalendarItem[] = [
    ...crm.map((c) => ({ id: c.id, source: 'crm' as const, at: c.at, kind: c.kind, title: c.clientName, note: c.note, done: c.done, href: `/rieltor/mijozlar/${c.clientId}` })),
    ...appts.map((a) => ({
      id: a.id,
      source: 'appointment' as const,
      at: a.at,
      kind: 'appointment' as const,
      title: `${a.propertyTitle} — ${a.requesterName}`,
      note: a.note,
      done: a.status === 'completed',
      href: `/mulklar/${a.propertyId}`,
    })),
  ]
  return items.sort((a, b) => a.at.getTime() - b.at.getTime())
}

export async function assignedProperties(realtorId: string) {
  return getDb()
    .select({
      id: properties.id,
      title: properties.title,
      status: properties.status,
      price: properties.price,
      region: properties.region,
      district: properties.district,
      dealType: properties.dealType,
      viewsCount: properties.viewsCount,
      commissionPercent: realtorAssignments.commissionPercent,
      assignedAt: realtorAssignments.createdAt,
      inquiries: sql<number>`(select count(*)::int from ${propertyEvents} pe where pe.property_id = ${properties.id} and pe.kind = 'inquiry')`,
    })
    .from(realtorAssignments)
    .innerJoin(properties, eq(properties.id, realtorAssignments.propertyId))
    .where(eq(realtorAssignments.realtorId, realtorId))
    .orderBy(desc(realtorAssignments.createdAt))
}

/** Active listings the realtor may ask to be assigned to (not yet assigned). */
export async function searchAssignableProperties(realtorId: string, q: string) {
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
  return getDb()
    .select({ id: properties.id, title: properties.title, price: properties.price, region: properties.region, district: properties.district })
    .from(properties)
    .where(
      and(
        eq(properties.status, 'active'),
        ne(properties.ownerId, realtorId),
        or(ilike(properties.title, like), ilike(properties.address, like), sql`${properties.id}::text = ${q}`),
        sql`not exists (select 1 from ${realtorAssignments} ra where ra.property_id = ${properties.id} and ra.realtor_id = ${realtorId})`,
      ),
    )
    .orderBy(desc(properties.publishedAt))
    .limit(10)
}

const tashkentMonth = sql<string>`to_char(${deals.completedAt} at time zone 'Asia/Tashkent', 'YYYY-MM')`

export async function realtorDeals(realtorId: string) {
  return getDb()
    .select({
      id: deals.id,
      status: deals.status,
      amount: deals.amount,
      realtorCommissionAmount: deals.realtorCommissionAmount,
      createdAt: deals.createdAt,
      completedAt: deals.completedAt,
      propertyId: properties.id,
      propertyTitle: properties.title,
    })
    .from(deals)
    .innerJoin(properties, eq(properties.id, deals.propertyId))
    .where(eq(deals.realtorId, realtorId))
    .orderBy(desc(deals.createdAt))
    .limit(1000)
}

/** Completed deals per Tashkent month for the last 12 months. */
export async function monthlyClosed(realtorId: string) {
  return getDb()
    .select({
      month: tashkentMonth,
      deals: count(),
      volume: sql<number>`coalesce(sum(${deals.amount}), 0)::bigint`.mapWith(Number),
      commission: sql<number>`coalesce(sum(${deals.realtorCommissionAmount}), 0)::bigint`.mapWith(Number),
    })
    .from(deals)
    .where(and(eq(deals.realtorId, realtorId), eq(deals.status, 'completed'), gte(deals.completedAt, sql`now() - interval '12 months'`)))
    .groupBy(tashkentMonth)
    .orderBy(asc(tashkentMonth))
}

export async function clientStatusCounts(realtorId: string): Promise<Record<ClientStatus, number>> {
  const rows = await getDb()
    .select({ status: crmClients.status, n: count() })
    .from(crmClients)
    .where(eq(crmClients.realtorId, realtorId))
    .groupBy(crmClients.status)
  const out: Record<ClientStatus, number> = { lead: 0, active: 0, won: 0, lost: 0 }
  for (const r of rows) out[r.status] = r.n
  return out
}

export async function upcomingInteractions(realtorId: string, limit: number) {
  return getDb()
    .select({ id: crmInteractions.id, at: crmInteractions.scheduledAt, kind: crmInteractions.kind, note: crmInteractions.note, clientId: crmClients.id, clientName: crmClients.fullName })
    .from(crmInteractions)
    .innerJoin(crmClients, eq(crmClients.id, crmInteractions.clientId))
    .where(and(eq(crmInteractions.realtorId, realtorId), eq(crmInteractions.done, false), gte(crmInteractions.scheduledAt, sql`now() - interval '1 day'`)))
    .orderBy(asc(crmInteractions.scheduledAt))
    .limit(limit)
}

export async function commissionTotals(realtorId: string) {
  const [row] = await getDb()
    .select({
      earned: sum(sql`case when ${deals.status} = 'completed' then ${deals.realtorCommissionAmount} else 0 end`).mapWith(Number),
      pipeline: sum(sql`case when ${deals.status} in ('initiated', 'escrow_funded', 'signed') then ${deals.realtorCommissionAmount} else 0 end`).mapWith(Number),
      earnedThisMonth: sum(
        sql`case when ${deals.status} = 'completed' and date_trunc('month', ${deals.completedAt} at time zone 'Asia/Tashkent') = date_trunc('month', now() at time zone 'Asia/Tashkent') then ${deals.realtorCommissionAmount} else 0 end`,
      ).mapWith(Number),
    })
    .from(deals)
    .where(eq(deals.realtorId, realtorId))
  return { earned: row?.earned ?? 0, pipeline: row?.pipeline ?? 0, earnedThisMonth: row?.earnedThisMonth ?? 0 }
}

export async function assignmentCount(realtorId: string): Promise<number> {
  const [row] = await getDb().select({ n: count() }).from(realtorAssignments).where(eq(realtorAssignments.realtorId, realtorId))
  return row?.n ?? 0
}

/** Realtors currently assigned to a property (for the owner-side assign form). */
export async function propertyRealtors(propertyIds: string[]) {
  if (propertyIds.length === 0) return []
  return getDb()
    .select({ propertyId: realtorAssignments.propertyId, realtorId: users.id, fullName: users.fullName, email: users.email, commissionPercent: realtorAssignments.commissionPercent })
    .from(realtorAssignments)
    .innerJoin(users, eq(users.id, realtorAssignments.realtorId))
    .where(inArray(realtorAssignments.propertyId, propertyIds))
}
