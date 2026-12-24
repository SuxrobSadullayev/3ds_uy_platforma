import { outer } from '@/lib/db/sql'
import 'server-only'
import { and, count, desc, eq, gt, gte, ilike, inArray, isNotNull, like, lt, or, sql, type AnyColumn } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { getDb, schema } from '@/lib/db'
import type { Role } from '@/lib/db/schema'
import { dateSpan, lastDays, type Range } from '@/lib/admin/period'
import { countsByKey, escapeLike, fillDaily, PAGE_SIZE, percent } from '@/lib/admin/shape'

const { users, organizations, properties, propertyMedia, payments, deals, kycSubmissions, auditLogs, sessions, auctions } = schema

type Enum<T extends { enumValues: readonly string[] }> = T['enumValues'][number]
export type UserStatus = Enum<typeof schema.userStatus>
export type KycStatus = Enum<typeof schema.kycStatus>
export type OrgType = Enum<typeof schema.organizationType>
export type OrgStatus = Enum<typeof schema.organizationStatus>
export type PaymentPurpose = Enum<typeof schema.paymentPurpose>
export type PaymentProvider = Enum<typeof schema.paymentProvider>
export type PaymentStatus = Enum<typeof schema.paymentStatus>
export type DealStatus = Enum<typeof schema.dealStatus>
export type PropertyStatus = Enum<typeof schema.propertyStatus>

/** sum() of a bigint column as a JS number (float8 keeps whole so'm exact up to 2^53). */
const sumOf = (col: AnyColumn) => sql<number>`coalesce(sum(${col}), 0)::float8`
const tashkentDay = (col: AnyColumn) => sql<string>`to_char(${col} at time zone 'Asia/Tashkent', 'YYYY-MM-DD')`
const offset = (page: number, size = PAGE_SIZE) => (page - 1) * size
const contains = (s: string) => `%${escapeLike(s)}%`
const inRange = (col: AnyColumn, r: { start?: Date; end?: Date }) =>
  and(r.start ? gte(col, r.start) : undefined, r.end ? lt(col, r.end) : undefined)

// ------------------------------------------------------------------ dashboard

export async function dashboardStats() {
  const db = getDb()
  const days = lastDays(30)
  const since = dateSpan(days[0]).start ?? new Date(Date.now() - 30 * 864e5)
  const today = dateSpan(days[days.length - 1]).start ?? new Date()

  const [revenueRows, [commission], roleRows, newUserRows, listingRows, dealRows, paymentDayRows, [pendingKyc], [newToday]] =
    await Promise.all([
      db.select({ key: payments.purpose, value: sumOf(payments.amount) }).from(payments).where(eq(payments.status, 'paid')).groupBy(payments.purpose),
      db.select({ value: sumOf(deals.commissionAmount) }).from(deals).where(eq(deals.status, 'completed')),
      db.select({ key: users.role, value: count() }).from(users).groupBy(users.role),
      db
        .select({ day: tashkentDay(users.createdAt), value: count() })
        .from(users)
        .where(gte(users.createdAt, since))
        .groupBy(tashkentDay(users.createdAt)),
      db.select({ key: properties.status, value: count() }).from(properties).groupBy(properties.status),
      db.select({ key: deals.status, value: count() }).from(deals).groupBy(deals.status),
      db
        .select({ day: tashkentDay(payments.paidAt), value: sumOf(payments.amount) })
        .from(payments)
        .where(and(eq(payments.status, 'paid'), gte(payments.paidAt, since)))
        .groupBy(tashkentDay(payments.paidAt)),
      db.select({ value: count() }).from(kycSubmissions).where(eq(kycSubmissions.status, 'pending')),
      db.select({ value: count() }).from(users).where(gte(users.createdAt, today)),
    ])

  const revenueByPurpose = countsByKey(schema.paymentPurpose.enumValues, revenueRows)
  const usersByRole = countsByKey(schema.userRole.enumValues, roleRows)
  const listingsByStatus = countsByKey(schema.propertyStatus.enumValues, listingRows)
  const dealsByStatus = countsByKey(schema.dealStatus.enumValues, dealRows)
  const totalUsers = Object.values(usersByRole).reduce((a, b) => a + b, 0)

  return {
    revenueTotal: Object.values(revenueByPurpose).reduce((a, b) => a + b, 0),
    revenueByPurpose,
    commissionTotal: commission?.value ?? 0,
    usersByRole,
    totalUsers,
    newUsersToday: newToday?.value ?? 0,
    newUsers: fillDaily(days, newUserRows),
    listingsByStatus,
    dealsByStatus,
    conversion: percent(dealsByStatus.completed, listingsByStatus.active),
    payments30d: fillDaily(days, paymentDayRows),
    pendingModeration: listingsByStatus.pending,
    pendingKyc: pendingKyc?.value ?? 0,
  }
}

// ------------------------------------------------------------------ users

export type UserFilters = { q?: string; role?: Role; status?: UserStatus; kyc?: KycStatus; page: number }

export async function listUsers(f: UserFilters) {
  const db = getDb()
  const where = and(
    f.q ? or(ilike(users.fullName, contains(f.q)), ilike(users.email, contains(f.q)), ilike(users.phone, contains(f.q))) : undefined,
    f.role ? eq(users.role, f.role) : undefined,
    f.status ? eq(users.status, f.status) : undefined,
    f.kyc ? eq(users.kycStatus, f.kyc) : undefined,
  )
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: users.role,
        status: users.status,
        kycStatus: users.kycStatus,
        orgName: organizations.name,
        createdAt: users.createdAt,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users)
      .leftJoin(organizations, eq(users.organizationId, organizations.id))
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset(f.page)),
    db.select({ value: count() }).from(users).where(where),
  ])
  return { rows, total: total?.value ?? 0 }
}

export async function getUserDetail(id: string) {
  const db = getDb()
  const [user] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      role: users.role,
      status: users.status,
      kycStatus: users.kycStatus,
      totpEnabled: users.totpEnabled,
      bonusPoints: users.bonusPoints,
      locale: users.locale,
      createdAt: users.createdAt,
      lastLoginAt: users.lastLoginAt,
      orgId: organizations.id,
      orgName: organizations.name,
      orgStatus: organizations.status,
    })
    .from(users)
    .leftJoin(organizations, eq(users.organizationId, organizations.id))
    .where(eq(users.id, id))
    .limit(1)
  if (!user) return null
  const actor = alias(users, 'actor')
  const [[sessionCount], [listingCount], [dealCount], recentAudit] = await Promise.all([
    db.select({ value: count() }).from(sessions).where(and(eq(sessions.userId, id), gt(sessions.expiresAt, new Date()))),
    db.select({ value: count() }).from(properties).where(eq(properties.ownerId, id)),
    db
      .select({ value: count() })
      .from(deals)
      .where(or(eq(deals.buyerId, id), eq(deals.sellerId, id), eq(deals.realtorId, id))),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        ip: auditLogs.ip,
        createdAt: auditLogs.createdAt,
        actorEmail: actor.email,
      })
      .from(auditLogs)
      .leftJoin(actor, eq(auditLogs.actorId, actor.id))
      .where(or(eq(auditLogs.actorId, id), and(eq(auditLogs.entityType, 'user'), eq(auditLogs.entityId, id))))
      .orderBy(desc(auditLogs.createdAt))
      .limit(20),
  ])
  return {
    user,
    sessions: sessionCount?.value ?? 0,
    listings: listingCount?.value ?? 0,
    deals: dealCount?.value ?? 0,
    recentAudit,
  }
}

// ------------------------------------------------------------------ organizations

export type OrgFilters = { q?: string; type?: OrgType; status?: OrgStatus; page: number }

export async function listOrganizations(f: OrgFilters) {
  const db = getDb()
  const where = and(
    f.q ? or(ilike(organizations.name, contains(f.q)), like(organizations.tin, contains(f.q))) : undefined,
    f.type ? eq(organizations.type, f.type) : undefined,
    f.status ? eq(organizations.status, f.status) : undefined,
  )
  const members = sql<number>`(select count(*)::int from ${users} where ${users.organizationId} = ${outer(organizations.id)})`
  const activeListings = sql<number>`(select count(*)::int from ${properties} where ${properties.organizationId} = ${outer(organizations.id)} and ${properties.status} = 'active')`
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: organizations.id,
        name: organizations.name,
        type: organizations.type,
        tin: organizations.tin,
        status: organizations.status,
        plan: organizations.plan,
        planUntil: organizations.planUntil,
        contractSignedAt: organizations.contractSignedAt,
        phone: organizations.phone,
        createdAt: organizations.createdAt,
        members,
        activeListings,
      })
      .from(organizations)
      .where(where)
      // pending first: those are waiting for a contract
      .orderBy(sql`case ${organizations.status} when 'pending' then 0 else 1 end`, desc(organizations.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset(f.page)),
    db.select({ value: count() }).from(organizations).where(where),
  ])
  return { rows, total: total?.value ?? 0 }
}

// ------------------------------------------------------------------ moderation

export const MODERATION_PAGE_SIZE = 10

export async function listPendingProperties(page: number) {
  const db = getDb()
  const where = eq(properties.status, 'pending')
  const [rows, [total]] = await Promise.all([
    db
      .select({
        property: properties,
        ownerName: users.fullName,
        ownerEmail: users.email,
        ownerPhone: users.phone,
        orgName: organizations.name,
      })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .leftJoin(organizations, eq(properties.organizationId, organizations.id))
      .where(where)
      .orderBy(properties.updatedAt)
      .limit(MODERATION_PAGE_SIZE)
      .offset(offset(page, MODERATION_PAGE_SIZE)),
    db.select({ value: count() }).from(properties).where(where),
  ])
  const ids = rows.map((r) => r.property.id)
  const media = ids.length
    ? await db
        .select({ id: propertyMedia.id, propertyId: propertyMedia.propertyId, kind: propertyMedia.kind, storageKey: propertyMedia.storageKey })
        .from(propertyMedia)
        .where(inArray(propertyMedia.propertyId, ids))
        .orderBy(propertyMedia.sortOrder)
    : []
  return {
    rows: rows.map((r) => ({ ...r, media: media.filter((m) => m.propertyId === r.property.id) })),
    total: total?.value ?? 0,
  }
}

export async function listActiveProperties(q: string | undefined, page: number) {
  const db = getDb()
  const where = and(
    eq(properties.status, 'active'),
    q ? or(ilike(properties.title, contains(q)), ilike(properties.cadastralNumber, contains(q))) : undefined,
  )
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: properties.id,
        title: properties.title,
        type: properties.type,
        dealType: properties.dealType,
        region: properties.region,
        price: properties.price,
        publishedAt: properties.publishedAt,
        ownerName: users.fullName,
        ownerId: users.id,
      })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(where)
      .orderBy(desc(properties.publishedAt))
      .limit(PAGE_SIZE)
      .offset(offset(page)),
    db.select({ value: count() }).from(properties).where(where),
  ])
  return { rows, total: total?.value ?? 0 }
}

// ------------------------------------------------------------------ KYC

export async function listKyc(tab: 'pending' | 'reviewed', page: number) {
  const db = getDb()
  const reviewer = alias(users, 'reviewer')
  const where = tab === 'pending' ? eq(kycSubmissions.status, 'pending') : inArray(kycSubmissions.status, ['verified', 'rejected'])
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: kycSubmissions.id,
        documentType: kycSubmissions.documentType,
        documentLast4: kycSubmissions.documentLast4,
        fileKey: kycSubmissions.fileKey,
        status: kycSubmissions.status,
        note: kycSubmissions.note,
        createdAt: kycSubmissions.createdAt,
        reviewedAt: kycSubmissions.reviewedAt,
        userId: users.id,
        userName: users.fullName,
        userEmail: users.email,
        userRole: users.role,
        reviewerEmail: reviewer.email,
      })
      .from(kycSubmissions)
      .innerJoin(users, eq(kycSubmissions.userId, users.id))
      .leftJoin(reviewer, eq(kycSubmissions.reviewedById, reviewer.id))
      .where(where)
      .orderBy(tab === 'pending' ? kycSubmissions.createdAt : desc(kycSubmissions.reviewedAt))
      .limit(PAGE_SIZE)
      .offset(offset(page)),
    db.select({ value: count() }).from(kycSubmissions).where(where),
  ])
  return { rows, total: total?.value ?? 0 }
}

// ------------------------------------------------------------------ transactions

export type PaymentFilters = {
  purpose?: PaymentPurpose
  provider?: PaymentProvider
  status?: PaymentStatus
  from?: string
  to?: string
  page: number
}

function paymentWhere(f: Omit<PaymentFilters, 'page'>) {
  return and(
    f.purpose ? eq(payments.purpose, f.purpose) : undefined,
    f.provider ? eq(payments.provider, f.provider) : undefined,
    f.status ? eq(payments.status, f.status) : undefined,
    inRange(payments.createdAt, dateSpan(f.from, f.to)),
  )
}

const paymentColumns = {
  id: payments.id,
  purpose: payments.purpose,
  provider: payments.provider,
  status: payments.status,
  amount: payments.amount,
  referenceId: payments.referenceId,
  providerTxId: payments.providerTxId,
  createdAt: payments.createdAt,
  paidAt: payments.paidAt,
  userId: users.id,
  userEmail: users.email,
  userName: users.fullName,
}

export async function listPayments(f: PaymentFilters) {
  const db = getDb()
  const where = paymentWhere(f)
  const [rows, [total], [sum]] = await Promise.all([
    db
      .select(paymentColumns)
      .from(payments)
      .innerJoin(users, eq(payments.userId, users.id))
      .where(where)
      .orderBy(desc(payments.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset(f.page)),
    db.select({ value: count() }).from(payments).where(where),
    db.select({ value: sumOf(payments.amount) }).from(payments).where(where),
  ])
  return { rows, total: total?.value ?? 0, sum: sum?.value ?? 0 }
}

/** Rows for CSV export; capped so one request cannot exhaust memory. */
export const CSV_MAX_ROWS = 50_000

export async function exportPayments(f: Omit<PaymentFilters, 'page'>) {
  return getDb()
    .select(paymentColumns)
    .from(payments)
    .innerJoin(users, eq(payments.userId, users.id))
    .where(paymentWhere(f))
    .orderBy(desc(payments.createdAt))
    .limit(CSV_MAX_ROWS)
}

export async function getPayment(id: string) {
  const [row] = await getDb()
    .select({ payment: payments, userEmail: users.email, userName: users.fullName, userPhone: users.phone })
    .from(payments)
    .innerJoin(users, eq(payments.userId, users.id))
    .where(eq(payments.id, id))
    .limit(1)
  return row ?? null
}

export async function listDeals(f: { status?: DealStatus; from?: string; to?: string; page: number }) {
  const db = getDb()
  const buyer = alias(users, 'buyer')
  const seller = alias(users, 'seller')
  const where = and(f.status ? eq(deals.status, f.status) : undefined, inRange(deals.createdAt, dateSpan(f.from, f.to)))
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: deals.id,
        status: deals.status,
        amount: deals.amount,
        commissionAmount: deals.commissionAmount,
        createdAt: deals.createdAt,
        completedAt: deals.completedAt,
        propertyId: properties.id,
        propertyTitle: properties.title,
        buyerId: buyer.id,
        buyerName: buyer.fullName,
        sellerId: seller.id,
        sellerName: seller.fullName,
      })
      .from(deals)
      .innerJoin(properties, eq(deals.propertyId, properties.id))
      .innerJoin(buyer, eq(deals.buyerId, buyer.id))
      .innerJoin(seller, eq(deals.sellerId, seller.id))
      .where(where)
      .orderBy(desc(deals.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset(f.page)),
    db.select({ value: count() }).from(deals).where(where),
  ])
  return { rows, total: total?.value ?? 0 }
}

// ------------------------------------------------------------------ audit log

export type AuditFilters = { actor?: string; action?: string; entityType?: string; ip?: string; from?: string; to?: string; page: number }

export const AUDIT_PAGE_SIZE = 50

export async function listAudit(f: AuditFilters) {
  const db = getDb()
  const where = and(
    f.actor ? ilike(users.email, contains(f.actor)) : undefined,
    f.action ? like(auditLogs.action, `${escapeLike(f.action)}%`) : undefined,
    f.entityType ? eq(auditLogs.entityType, f.entityType) : undefined,
    f.ip ? eq(auditLogs.ip, f.ip) : undefined,
    inRange(auditLogs.createdAt, dateSpan(f.from, f.to)),
  )
  const [rows, [total], entityTypes] = await Promise.all([
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        ip: auditLogs.ip,
        userAgent: auditLogs.userAgent,
        metadata: auditLogs.metadata,
        createdAt: auditLogs.createdAt,
        actorId: users.id,
        actorEmail: users.email,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .where(where)
      .orderBy(desc(auditLogs.id))
      .limit(AUDIT_PAGE_SIZE)
      .offset(offset(f.page, AUDIT_PAGE_SIZE)),
    db.select({ value: count() }).from(auditLogs).leftJoin(users, eq(auditLogs.actorId, users.id)).where(where),
    db.selectDistinct({ value: auditLogs.entityType }).from(auditLogs).orderBy(auditLogs.entityType).limit(100),
  ])
  return { rows, total: total?.value ?? 0, entityTypes: entityTypes.map((e) => e.value) }
}

// ------------------------------------------------------------------ broadcast

export function audienceWhere(audience: Role | 'all') {
  return and(eq(users.status, 'active'), audience === 'all' ? undefined : eq(users.role, audience))
}

export async function countAudience(audience: Role | 'all'): Promise<number> {
  const [row] = await getDb().select({ value: count() }).from(users).where(audienceWhere(audience))
  return row?.value ?? 0
}

// ------------------------------------------------------------------ reports

export async function periodReport(range: Range) {
  const db = getDb()
  const r = range
  const [[newUsers], [listings], [dealsRow], purposeRows, [held], [sold]] = await Promise.all([
    db.select({ value: count() }).from(users).where(inRange(users.createdAt, r)),
    db.select({ value: count() }).from(properties).where(inRange(properties.publishedAt, r)),
    db
      .select({ count: count(), volume: sumOf(deals.amount), commission: sumOf(deals.commissionAmount) })
      .from(deals)
      .where(and(eq(deals.status, 'completed'), inRange(deals.completedAt, r))),
    db
      .select({ purpose: payments.purpose, count: count(), sum: sumOf(payments.amount) })
      .from(payments)
      .where(and(eq(payments.status, 'paid'), inRange(payments.paidAt, r)))
      .groupBy(payments.purpose),
    db
      .select({ value: count() })
      .from(auctions)
      .where(and(inArray(auctions.status, ['ended', 'finalized']), inRange(auctions.endsAt, r))),
    db
      .select({ count: count(), value: sumOf(auctions.currentPrice) })
      .from(auctions)
      .where(and(eq(auctions.status, 'finalized'), isNotNull(auctions.winnerId), inRange(auctions.endsAt, r))),
  ])
  const byPurpose = schema.paymentPurpose.enumValues.map((purpose) => {
    const row = purposeRows.find((p) => p.purpose === purpose)
    return { purpose, count: row?.count ?? 0, sum: row?.sum ?? 0 }
  })
  return {
    newUsers: newUsers?.value ?? 0,
    listingsPublished: listings?.value ?? 0,
    dealsCompleted: dealsRow?.count ?? 0,
    dealsVolume: dealsRow?.volume ?? 0,
    commission: dealsRow?.commission ?? 0,
    paymentsTotal: byPurpose.reduce((a, b) => a + b.sum, 0),
    byPurpose,
    auctionsHeld: held?.value ?? 0,
    auctionsSold: sold?.count ?? 0,
    auctionsSoldValue: sold?.value ?? 0,
  }
}

export type PeriodReport = Awaited<ReturnType<typeof periodReport>>

export async function settingsMeta() {
  const [row] = await getDb()
    .select({ updatedAt: schema.platformSettings.updatedAt, email: users.email })
    .from(schema.platformSettings)
    .leftJoin(users, eq(schema.platformSettings.updatedById, users.id))
    .where(eq(schema.platformSettings.key, 'platform'))
    .limit(1)
  return row ?? null
}
