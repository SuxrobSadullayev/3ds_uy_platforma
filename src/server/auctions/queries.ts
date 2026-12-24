import { outer } from '@/lib/db/sql'
import 'server-only'
import { and, asc, desc, eq, gt, gte, inArray, lt, lte, ne, notInArray, or, sql } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'
import { minNextBid, type AuctionStatus } from '@/lib/auction/rules'
import type { AuctionSnapshot, PublicBid } from '@/lib/auction/types'
import type { SessionUser } from '@/lib/auth/session'
import { syncAuctions } from './lifecycle'

const { auctions, auctionParticipants, bids, properties, propertyMedia, documents } = schema

export type Auction = typeof auctions.$inferSelect
export type AuctionTab = 'live' | 'upcoming' | 'ended'
export const AUCTION_TABS: readonly AuctionTab[] = ['live', 'upcoming', 'ended']

const PUBLIC_STATUSES: AuctionStatus[] = ['scheduled', 'live', 'ended', 'finalized', 'cancelled']

/** Drafts are visible only to their creator and super admins. */
export function canView(a: Pick<Auction, 'status' | 'createdById'>, viewer: SessionUser | null): boolean {
  if (a.status !== 'draft') return true
  return !!viewer && (viewer.role === 'super_admin' || viewer.id === a.createdById)
}

/** Operators manage their own auctions; super admins manage all. */
export function canManage(a: Pick<Auction, 'createdById'>, user: SessionUser): boolean {
  return user.role === 'super_admin' || (user.role === 'state_operator' && a.createdById === user.id)
}

/** Counts participants who paid the deposit (incl. ones whose deposit was released after the end). */
const qualified = sql<number>`count(*) filter (where ${auctionParticipants.depositStatus} <> 'pending')::int`

export type AuctionCard = Pick<
  Auction,
  'id' | 'title' | 'lotNumber' | 'type' | 'status' | 'startingPrice' | 'currentPrice' | 'bidCount' | 'startsAt' | 'endsAt'
> & { region: string | null; coverKey: string | null }

function tabFilter(tab: AuctionTab, now: Date) {
  switch (tab) {
    case 'live':
      return or(and(eq(auctions.status, 'live'), gt(auctions.endsAt, now)), and(eq(auctions.status, 'scheduled'), lte(auctions.startsAt, now), gt(auctions.endsAt, now)))
    case 'upcoming':
      return and(eq(auctions.status, 'scheduled'), gt(auctions.startsAt, now))
    case 'ended':
      return or(inArray(auctions.status, ['ended', 'finalized', 'cancelled']), and(inArray(auctions.status, ['scheduled', 'live']), lte(auctions.endsAt, now)))
  }
}

export async function listPublicAuctions(tab: AuctionTab, limit = 60, synced = false): Promise<AuctionCard[]> {
  const now = new Date()
  const cover = sql<string | null>`(
    select ${propertyMedia.storageKey} from ${propertyMedia}
    where ${propertyMedia.propertyId} = ${auctions.propertyId} and ${propertyMedia.kind} = 'image'
    order by ${propertyMedia.sortOrder} asc limit 1
  )`
  const rows = await getDb()
    .select({
      id: auctions.id,
      title: auctions.title,
      lotNumber: auctions.lotNumber,
      type: auctions.type,
      status: auctions.status,
      startingPrice: auctions.startingPrice,
      currentPrice: auctions.currentPrice,
      bidCount: auctions.bidCount,
      startsAt: auctions.startsAt,
      endsAt: auctions.endsAt,
      region: properties.region,
      coverKey: cover,
    })
    .from(auctions)
    .leftJoin(properties, eq(properties.id, auctions.propertyId))
    .where(and(inArray(auctions.status, PUBLIC_STATUSES), tabFilter(tab, now)))
    .orderBy(tab === 'ended' ? desc(auctions.endsAt) : tab === 'live' ? asc(auctions.endsAt) : asc(auctions.startsAt))
    .limit(limit)
  // Rows whose times passed are transitioned now so cards never show stale states.
  if (!synced && (await syncAuctions(rows))) return listPublicAuctions(tab, limit, true)
  return rows
}

export async function getAuction(id: string): Promise<Auction | null> {
  const [a] = await getDb().select().from(auctions).where(eq(auctions.id, id)).limit(1)
  if (!a) return null
  if (await syncAuctions([a])) {
    const [fresh] = await getDb().select().from(auctions).where(eq(auctions.id, id)).limit(1)
    return fresh ?? null
  }
  return a
}

export async function getAuctionSnapshot(a: Auction): Promise<AuctionSnapshot> {
  const db = getDb()
  const hidden = a.type === 'sealed' && (a.status === 'live' || a.status === 'scheduled')
  const [feed, [counts]] = await Promise.all([
    db
      .select({ id: bids.id, alias: auctionParticipants.alias, amount: bids.amount, createdAt: bids.createdAt, userId: bids.userId })
      .from(bids)
      .innerJoin(auctionParticipants, and(eq(auctionParticipants.auctionId, bids.auctionId), eq(auctionParticipants.userId, bids.userId)))
      .where(eq(bids.auctionId, a.id))
      .orderBy(desc(bids.createdAt))
      .limit(20),
    db.select({ n: qualified }).from(auctionParticipants).where(eq(auctionParticipants.auctionId, a.id)),
  ])
  let winner: AuctionSnapshot['winner'] = null
  if (a.winningBidId && a.winnerId) {
    const [w] = await db
      .select({ alias: auctionParticipants.alias, amount: bids.amount })
      .from(bids)
      .innerJoin(auctionParticipants, and(eq(auctionParticipants.auctionId, bids.auctionId), eq(auctionParticipants.userId, bids.userId)))
      .where(eq(bids.id, a.winningBidId))
      .limit(1)
    winner = w ?? null
  }
  return {
    id: a.id,
    type: a.type,
    status: a.status,
    startingPrice: a.startingPrice,
    minIncrement: a.minIncrement,
    currentPrice: hidden ? null : a.currentPrice,
    minNextBid: minNextBid(a),
    bidCount: a.bidCount,
    participantCount: counts?.n ?? 0,
    startsAt: a.startsAt.toISOString(),
    endsAt: a.endsAt.toISOString(),
    serverNow: new Date().toISOString(),
    bids: feed.map((b): PublicBid => ({ id: b.id, alias: b.alias, amount: hidden ? null : b.amount, createdAt: b.createdAt.toISOString() })),
    winner,
    paymentDueAt: a.paymentDueAt?.toISOString() ?? null,
  }
}

export type ViewerState = {
  participant: { alias: string; depositStatus: 'pending' | 'paid' | 'refunded' | 'forfeited' } | null
  myBid: { amount: number; createdAt: Date } | null
}

export async function getViewerState(auctionId: string, userId: string): Promise<ViewerState> {
  const db = getDb()
  const [[participant], [myBid]] = await Promise.all([
    db
      .select({ alias: auctionParticipants.alias, depositStatus: auctionParticipants.depositStatus })
      .from(auctionParticipants)
      .where(and(eq(auctionParticipants.auctionId, auctionId), eq(auctionParticipants.userId, userId)))
      .limit(1),
    db
      .select({ amount: bids.amount, createdAt: bids.createdAt })
      .from(bids)
      .where(and(eq(bids.auctionId, auctionId), eq(bids.userId, userId)))
      .orderBy(desc(bids.amount))
      .limit(1),
  ])
  return { participant: participant ?? null, myBid: myBid ?? null }
}

export async function getLinkedProperty(propertyId: string) {
  const db = getDb()
  const [property] = await db
    .select({
      id: properties.id,
      title: properties.title,
      region: properties.region,
      district: properties.district,
      address: properties.address,
      areaM2: properties.areaM2,
      rooms: properties.rooms,
      floor: properties.floor,
      totalFloors: properties.totalFloors,
      yearBuilt: properties.yearBuilt,
      cadastralNumber: properties.cadastralNumber,
      tour360Url: properties.tour360Url,
      status: properties.status,
    })
    .from(properties)
    .where(eq(properties.id, propertyId))
    .limit(1)
  if (!property) return null
  const media = await db
    .select({ id: propertyMedia.id, kind: propertyMedia.kind, storageKey: propertyMedia.storageKey })
    .from(propertyMedia)
    .where(eq(propertyMedia.propertyId, propertyId))
    .orderBy(asc(propertyMedia.sortOrder))
    .limit(24)
  return { ...property, media }
}

export async function listAuctionDocuments(auctionId: string) {
  return getDb()
    .select({ id: documents.id, kind: documents.kind, title: documents.title, createdAt: documents.createdAt })
    .from(documents)
    .where(eq(documents.referenceId, auctionId))
    .orderBy(desc(documents.createdAt))
}

// ---------------------------------------------------------------- operator

/** Auctions the user manages (own for operators, all for super admin). */
function managedBy(user: SessionUser) {
  return user.role === 'super_admin' ? undefined : eq(auctions.createdById, user.id)
}

export type ManagedAuctionRow = Pick<
  Auction,
  'id' | 'title' | 'lotNumber' | 'type' | 'status' | 'startingPrice' | 'currentPrice' | 'bidCount' | 'startsAt' | 'endsAt'
> & { participants: number }

export async function listManagedAuctions(user: SessionUser, status?: AuctionStatus, synced = false): Promise<ManagedAuctionRow[]> {
  const rows = await getDb()
    .select({
      id: auctions.id,
      title: auctions.title,
      lotNumber: auctions.lotNumber,
      type: auctions.type,
      status: auctions.status,
      startingPrice: auctions.startingPrice,
      currentPrice: auctions.currentPrice,
      bidCount: auctions.bidCount,
      startsAt: auctions.startsAt,
      endsAt: auctions.endsAt,
      participants: sql<number>`(select count(*)::int from ${auctionParticipants} where ${auctionParticipants.auctionId} = ${outer(auctions.id)})`,
    })
    .from(auctions)
    .where(and(managedBy(user), status ? eq(auctions.status, status) : undefined))
    .orderBy(desc(auctions.createdAt))
    .limit(200)
  if (!synced && (await syncAuctions(rows))) return listManagedAuctions(user, status, true)
  return rows
}

export async function getManagedAuction(id: string, user: SessionUser): Promise<Auction | null> {
  const a = await getAuction(id)
  return a && canManage(a, user) ? a : null
}

export async function listParticipantsWithIdentity(auctionId: string) {
  return getDb()
    .select({
      userId: auctionParticipants.userId,
      alias: auctionParticipants.alias,
      depositStatus: auctionParticipants.depositStatus,
      registeredAt: auctionParticipants.registeredAt,
      fullName: schema.users.fullName,
      email: schema.users.email,
      phone: schema.users.phone,
      kycStatus: schema.users.kycStatus,
    })
    .from(auctionParticipants)
    .innerJoin(schema.users, eq(schema.users.id, auctionParticipants.userId))
    .where(eq(auctionParticipants.auctionId, auctionId))
    .orderBy(asc(auctionParticipants.registeredAt))
}

export async function listBidsWithIdentity(auctionId: string) {
  return getDb()
    .select({
      id: bids.id,
      amount: bids.amount,
      createdAt: bids.createdAt,
      userId: bids.userId,
      fullName: schema.users.fullName,
      alias: auctionParticipants.alias,
    })
    .from(bids)
    .innerJoin(schema.users, eq(schema.users.id, bids.userId))
    .leftJoin(auctionParticipants, and(eq(auctionParticipants.auctionId, bids.auctionId), eq(auctionParticipants.userId, bids.userId)))
    .where(eq(bids.auctionId, auctionId))
    .orderBy(desc(bids.createdAt))
    .limit(500)
}

/** State-owned properties that can be put up for auction (not sold, not already in an active auction). */
export async function listAuctionableProperties(currentAuctionId?: string) {
  const busy = getDb()
    .select({ id: auctions.propertyId })
    .from(auctions)
    .where(
      and(
        inArray(auctions.status, ['draft', 'scheduled', 'live', 'ended']),
        sql`${auctions.propertyId} is not null`,
        currentAuctionId ? ne(auctions.id, currentAuctionId) : undefined,
      ),
    )
  return getDb()
    .select({ id: properties.id, title: properties.title, region: properties.region, district: properties.district })
    .from(properties)
    .where(and(eq(properties.type, 'state'), ne(properties.status, 'sold'), notInArray(properties.id, busy)))
    .orderBy(asc(properties.title))
    .limit(500)
}

export type OperatorReport = {
  byMonth: { month: string; created: number; finalized: number; soldValue: number; startingValue: number }[]
  totals: { auctions: number; live: number; scheduled: number; sold: number; soldValue: number; startingValue: number; participants: number; bids: number; avgParticipants: number }
}

export async function getOperatorReport(user: SessionUser, from: Date, to: Date): Promise<OperatorReport> {
  const db = getDb()
  const scope = and(managedBy(user), gte(auctions.createdAt, from), lt(auctions.createdAt, to))
  const sold = sql`${auctions.status} in ('ended','finalized') and ${auctions.winnerId} is not null`
  const month = sql<string>`to_char(date_trunc('month', ${auctions.createdAt} at time zone 'Asia/Tashkent'), 'YYYY-MM')`
  const [byMonth, [totals], [part]] = await Promise.all([
    db
      .select({
        month,
        created: sql<number>`count(*)::int`,
        finalized: sql<number>`count(*) filter (where ${sold})::int`,
        soldValue: sql<number>`coalesce(sum(${auctions.currentPrice}) filter (where ${sold}), 0)::bigint`.mapWith(Number),
        startingValue: sql<number>`coalesce(sum(${auctions.startingPrice}) filter (where ${sold}), 0)::bigint`.mapWith(Number),
      })
      .from(auctions)
      .where(scope)
      .groupBy(month)
      .orderBy(month),
    db
      .select({
        auctions: sql<number>`count(*)::int`,
        live: sql<number>`count(*) filter (where ${auctions.status} = 'live')::int`,
        scheduled: sql<number>`count(*) filter (where ${auctions.status} = 'scheduled')::int`,
        sold: sql<number>`count(*) filter (where ${sold})::int`,
        soldValue: sql<number>`coalesce(sum(${auctions.currentPrice}) filter (where ${sold}), 0)::bigint`.mapWith(Number),
        startingValue: sql<number>`coalesce(sum(${auctions.startingPrice}) filter (where ${sold}), 0)::bigint`.mapWith(Number),
        bids: sql<number>`coalesce(sum(${auctions.bidCount}), 0)::int`,
      })
      .from(auctions)
      .where(scope),
    db
      .select({
        participants: sql<number>`count(*) filter (where ${auctionParticipants.depositStatus} <> 'pending')::int`,
        auctionsWithParticipants: sql<number>`count(distinct ${auctionParticipants.auctionId})::int`,
      })
      .from(auctionParticipants)
      .innerJoin(auctions, eq(auctions.id, auctionParticipants.auctionId))
      .where(scope),
  ])
  const participants = part?.participants ?? 0
  const t = totals ?? { auctions: 0, live: 0, scheduled: 0, sold: 0, soldValue: 0, startingValue: 0, bids: 0 }
  return {
    byMonth,
    totals: { ...t, participants, avgParticipants: t.auctions > 0 ? Math.round((participants / t.auctions) * 10) / 10 : 0 },
  }
}

/** Per-auction rows for the CSV export. */
export async function listReportRows(user: SessionUser, from: Date, to: Date) {
  return getDb()
    .select({
      lotNumber: auctions.lotNumber,
      title: auctions.title,
      type: auctions.type,
      status: auctions.status,
      startingPrice: auctions.startingPrice,
      finalPrice: auctions.currentPrice,
      bidCount: auctions.bidCount,
      participants: sql<number>`(select count(*)::int from ${auctionParticipants} where ${auctionParticipants.auctionId} = ${outer(auctions.id)} and ${auctionParticipants.depositStatus} <> 'pending')`,
      startsAt: auctions.startsAt,
      endsAt: auctions.endsAt,
      winnerId: auctions.winnerId,
    })
    .from(auctions)
    .where(and(managedBy(user), gte(auctions.createdAt, from), lt(auctions.createdAt, to)))
    .orderBy(asc(auctions.createdAt))
    .limit(10_000)
}
