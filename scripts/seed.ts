/**
 * Database seed. Run with `npm run db:seed`.
 *
 * - Always: ensures a super admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD (never overwrites an existing account).
 * - SEED_DEMO=true: inserts a reproducible demo dataset (refused when NODE_ENV=production unless SEED_DEMO_FORCE=true).
 *   Idempotent: skipped when the demo marker user already exists.
 *
 * Runs outside Next.js, so it must not import `server-only` modules.
 */
import { randomBytes } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { hash } from '@node-rs/argon2'
import { sql } from 'drizzle-orm'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from '../src/lib/db/schema'
import { LOCATIONS } from './seed-data/locations'
import { buildProperties, type OwnerKey, type PropertySeed } from './seed-data/properties'
import { createRng, priceHistory, roundPrice } from './seed-data/random'

type Db = NodePgDatabase<typeof schema>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

// Same argon2id parameters as src/lib/auth/password.ts, so seeded accounts log in normally.
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const
const DEMO_DOMAIN = 'demo.3dmulk.uz'
const DEMO_MARKER_EMAIL = `buyer@${DEMO_DOMAIN}`
const COMMISSION_PERCENT = 2 // matches DEFAULT_SETTINGS.commissionPercent
const DAY = 86_400_000

if (existsSync('.env')) process.loadEnvFile('.env')

function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return 'must be at least 10 characters'
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return 'must contain a letter and a digit'
  return null
}

const referral = () => randomBytes(6).toString('base64url').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase().padEnd(8, 'X')

async function ensureAdmin(db: Db): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.SEED_ADMIN_PASSWORD
  if (!email || !password) {
    console.log('[seed] SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set — skipping super admin')
    return
  }
  const [existing] = await db
    .select({ id: schema.users.id, role: schema.users.role })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${email}`)
    .limit(1)
  if (existing) {
    console.log(`[seed] admin ${email} already exists (role ${existing.role}) — left unchanged`)
    return
  }
  const problem = passwordProblem(password)
  if (problem) throw new Error(`SEED_ADMIN_PASSWORD ${problem}`)
  await db.insert(schema.users).values({
    email,
    fullName: 'Platforma administratori',
    passwordHash: await hash(password, ARGON),
    role: 'super_admin',
    kycStatus: 'verified',
    referralCode: referral(),
  })
  console.log(`[seed] super admin created: ${email}`)
}

// ------------------------------------------------------------------ demo data

const DEMO_USERS = [
  { key: 'admin', role: 'super_admin', fullName: 'Demo Administrator', org: null },
  { key: 'company1', role: 'company', fullName: 'Rustam Karimov', org: 'company1' },
  { key: 'company2', role: 'company', fullName: 'Dilnoza Rahimova', org: 'company2' },
  { key: 'company3', role: 'company', fullName: 'Shoxrux Toshpo‘latov', org: 'company3' },
  { key: 'bank', role: 'bank', fullName: 'Malika Yusupova', org: 'bank1' },
  { key: 'bank2', role: 'bank', fullName: 'Jasur Abdullayev', org: 'bank2' },
  { key: 'buyer', role: 'buyer', fullName: 'Aziz Nematov', org: null },
  { key: 'buyer2', role: 'buyer', fullName: 'Nodira Saidova', org: null },
  { key: 'buyer3', role: 'buyer', fullName: 'Bekzod Ergashev', org: null },
  { key: 'investor', role: 'investor', fullName: 'Sardor Mirzayev', org: null },
  { key: 'realtor', role: 'realtor', fullName: 'Gulnora Xolmatova', org: null },
  { key: 'operator', role: 'state_operator', fullName: 'Davron Qodirov', org: null },
] as const
type UserKey = (typeof DEMO_USERS)[number]['key']

const DEMO_ORGS = [
  { key: 'company1', type: 'company', name: 'Yangi Shahar Qurilish MChJ', tin: '309870101', plan: 'pro', website: 'https://yangishahar.demo.3dmulk.uz' },
  { key: 'company2', type: 'company', name: 'Oq Saroy Development MChJ', tin: '309870102', plan: 'standard', website: null },
  { key: 'company3', type: 'company', name: 'Zarafshon Invest Qurilish MChJ', tin: '309870103', plan: 'standard', website: null },
  { key: 'bank1', type: 'bank', name: 'Barqaror Bank ATB', tin: '209870201', plan: 'standard', website: null },
  { key: 'bank2', type: 'bank', name: 'Yashil Moliya Bank ATB', tin: '209870202', plan: 'standard', website: null },
] as const
type OrgKey = (typeof DEMO_ORGS)[number]['key']

function imageSize(n: number): number {
  const p = join(process.cwd(), 'public', 'images', `property-${n}.png`)
  return existsSync(p) ? statSync(p).size : 0
}

function must<T>(v: T | undefined, what: string): T {
  if (v === undefined) throw new Error(`[seed] missing ${what}`)
  return v
}

async function seedDemo(tx: Tx, password: string, now: Date): Promise<void> {
  const rng = createRng(20260701)
  const at = (days: number) => new Date(now.getTime() + days * DAY)

  // organizations
  const orgs = new Map<OrgKey, string>()
  for (const o of DEMO_ORGS) {
    const [row] = await tx
      .insert(schema.organizations)
      .values({
        type: o.type,
        name: o.name,
        tin: o.tin,
        status: 'active',
        plan: o.plan,
        planUntil: o.plan === 'pro' ? at(60) : null,
        contractSignedAt: at(-200),
        phone: `+99871200${String(orgs.size + 11).padStart(4, '0')}`,
        website: o.website,
      })
      .returning({ id: schema.organizations.id })
    orgs.set(o.key, must(row, `org ${o.key}`).id)
  }

  // users
  const passwordHash = await hash(password, ARGON)
  const users = new Map<UserKey, string>()
  for (const [i, u] of DEMO_USERS.entries()) {
    const [row] = await tx
      .insert(schema.users)
      .values({
        email: `${u.key}@${DEMO_DOMAIN}`,
        phone: `+99890100${String(i + 1).padStart(4, '0')}`,
        fullName: u.fullName,
        passwordHash,
        role: u.role,
        organizationId: u.org ? must(orgs.get(u.org), u.org) : null,
        kycStatus: ['buyer', 'investor', 'state_operator', 'super_admin'].includes(u.role) ? 'verified' : 'none',
        referralCode: `DEMO${String(i + 1).padStart(4, '0')}`,
        bonusPoints: u.key === 'buyer' ? 200 : 0,
        createdAt: at(-420 + i),
      })
      .returning({ id: schema.users.id })
    users.set(u.key, must(row, `user ${u.key}`).id)
  }
  const uid = (k: UserKey) => must(users.get(k), `user ${k}`)
  const ownerOf: Record<OwnerKey, { userId: string; orgId: string | null }> = {
    company1: { userId: uid('company1'), orgId: must(orgs.get('company1'), 'company1') },
    company2: { userId: uid('company2'), orgId: must(orgs.get('company2'), 'company2') },
    company3: { userId: uid('company3'), orgId: must(orgs.get('company3'), 'company3') },
    realtor: { userId: uid('realtor'), orgId: null },
    investor: { userId: uid('investor'), orgId: null },
    state: { userId: uid('operator'), orgId: null },
  }

  // properties, media, price history
  const seeds = buildProperties(rng, now)
  const prop = new Map<number, { id: string; seed: PropertySeed }>()
  for (const s of seeds) {
    const owner = ownerOf[s.owner]
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- strip seed-only fields before insert
    const { key, owner: _owner, images, ...cols } = s
    const [row] = await tx
      .insert(schema.properties)
      .values({ ...cols, ownerId: owner.userId, organizationId: owner.orgId, updatedAt: s.publishedAt ?? s.createdAt })
      .returning({ id: schema.properties.id })
    const id = must(row, `property ${key}`).id
    prop.set(key, { id, seed: s })
    await tx.insert(schema.propertyMedia).values(
      images.map((n, sortOrder) => ({
        propertyId: id,
        kind: 'image' as const,
        storageKey: `/images/property-${n}.png`,
        mimeType: 'image/png',
        sizeBytes: imageSize(n),
        sortOrder,
      })),
    )
    const months = s.status === 'pending' ? 1 : 12
    const points = priceHistory(s.price, months, rng, { step: s.dealType === 'rent' ? 100_000 : 1_000_000 })
    await tx.insert(schema.priceHistory).values(
      points.map((price, k) => ({
        propertyId: id,
        price,
        recordedAt: months === 1 ? s.createdAt : new Date(now.getTime() - (months - 1 - k) * 30 * DAY),
      })),
    )
  }
  const pid = (k: number) => must(prop.get(k), `property #${k}`).id
  const pseed = (k: number) => must(prop.get(k), `property #${k}`).seed

  // completed deals for the sold listings (#8 → buyer, #24 → investor)
  const deals: { key: number; buyer: UserKey; daysAgo: number }[] = [
    { key: 8, buyer: 'buyer2', daysAgo: 40 },
    { key: 24, buyer: 'investor', daysAgo: 95 },
  ]
  for (const d of deals) {
    const s = pseed(d.key)
    const done = at(-d.daysAgo)
    await tx.insert(schema.deals).values({
      propertyId: pid(d.key),
      buyerId: uid(d.buyer),
      sellerId: ownerOf[s.owner].userId,
      amount: s.price,
      commissionPercent: COMMISSION_PERCENT,
      commissionAmount: Math.round((s.price * COMMISSION_PERCENT) / 100),
      status: 'completed',
      buyerSignedAt: new Date(done.getTime() - 3 * DAY),
      sellerSignedAt: new Date(done.getTime() - 2 * DAY),
      completedAt: done,
      createdAt: new Date(done.getTime() - 10 * DAY),
    })
  }

  // banks: mortgage products + applications
  const products = [
    { org: 'bank1', name: 'Yangi uy ipotekasi', rate: 18.5, term: 240, down: 30, max: 1_200_000_000 },
    { org: 'bank1', name: 'Yoshlar ipotekasi', rate: 16, term: 180, down: 25, max: 600_000_000 },
    { org: 'bank2', name: 'Standart ipoteka', rate: 19.9, term: 240, down: 30, max: 1_500_000_000 },
    { org: 'bank2', name: 'Birlamchi bozor ipotekasi', rate: 17.5, term: 216, down: 25, max: 900_000_000 },
  ] as const
  const productIds: string[] = []
  for (const p of products) {
    const [row] = await tx
      .insert(schema.mortgageProducts)
      .values({
        organizationId: must(orgs.get(p.org), p.org),
        name: p.name,
        annualRatePercent: p.rate,
        maxTermMonths: p.term,
        minDownPaymentPercent: p.down,
        maxAmount: p.max,
      })
      .returning({ id: schema.mortgageProducts.id })
    productIds.push(must(row, p.name).id)
  }
  const p1 = pseed(1)
  const p7 = pseed(7)
  await tx.insert(schema.mortgageApplications).values([
    {
      applicantId: uid('buyer'),
      productId: must(productIds[0], 'product 0'),
      propertyId: pid(1),
      propertyPrice: p1.price,
      downPayment: roundPrice(p1.price * 0.3),
      termMonths: 180,
      monthlyIncome: 18_000_000,
      status: 'submitted',
      createdAt: at(-2),
    },
    {
      applicantId: uid('buyer3'),
      productId: must(productIds[3], 'product 3'),
      propertyId: pid(7),
      propertyPrice: p7.price,
      downPayment: roundPrice(p7.price * 0.35),
      termMonths: 216,
      monthlyIncome: 26_000_000,
      status: 'pre_approved',
      approvedRatePercent: 17.5,
      decisionNote: "Daromad hujjatlari tasdiqlandi. Yakuniy tasdiq uchun mulk baholash hisoboti kerak.",
      decidedById: uid('bank2'),
      decidedAt: at(-1),
      createdAt: at(-6),
    },
  ])

  // e-auctions on state properties #37–#40
  type AuctionPlan = {
    key: number
    type: 'open' | 'sealed' | 'timed'
    status: 'live' | 'scheduled' | 'ended'
    startsIn: number
    endsIn: number
    bidders: UserKey[]
    bids: number
  }
  const auctionPlans: AuctionPlan[] = [
    { key: 37, type: 'open', status: 'live', startsIn: -2, endsIn: 3, bidders: ['buyer', 'investor', 'buyer2'], bids: 5 },
    { key: 38, type: 'timed', status: 'live', startsIn: -0.25, endsIn: 0.8, bidders: ['investor', 'buyer3'], bids: 2 },
    { key: 39, type: 'sealed', status: 'scheduled', startsIn: 4, endsIn: 6, bidders: ['investor', 'buyer'], bids: 0 },
    { key: 40, type: 'open', status: 'ended', startsIn: -12, endsIn: -9, bidders: ['buyer2', 'investor', 'buyer3'], bids: 6 },
  ]
  for (const [i, a] of auctionPlans.entries()) {
    const s = pseed(a.key)
    const start = roundPrice(s.price, 10_000_000)
    const step = roundPrice(start * 0.01)
    const startsAt = at(a.startsIn)
    const endsAt = at(a.endsIn)
    const [auction] = await tx
      .insert(schema.auctions)
      .values({
        propertyId: pid(a.key),
        createdById: uid('operator'),
        title: s.title,
        description: `${s.description} Boshlang'ich narx davlat baholovchisi xulosasi asosida belgilangan. G'olib auktsion yakunidan keyin 10 kun ichida to'liq to'lovni amalga oshiradi.`,
        lotNumber: `DEMO-2026-${String(i + 1).padStart(3, '0')}`,
        type: a.type,
        status: a.status,
        startingPrice: start,
        minIncrement: step,
        depositAmount: roundPrice(start * 0.1),
        participationFee: 250_000,
        currentPrice: start,
        startsAt,
        endsAt,
        createdAt: at(a.startsIn - 14),
      })
      .returning({ id: schema.auctions.id })
    const auctionId = must(auction, `auction ${a.key}`).id
    await tx.insert(schema.auctionParticipants).values(
      a.bidders.map((u, k) => ({
        auctionId,
        userId: uid(u),
        alias: `Ishtirokchi №${k + 1}`,
        depositStatus: a.status === 'scheduled' && k > 0 ? ('pending' as const) : ('paid' as const),
        registeredAt: new Date(startsAt.getTime() - (3 - k * 0.5) * DAY),
      })),
    )
    let price = start
    let last: { id: string; userId: string } | null = null
    for (let b = 0; b < a.bids; b++) {
      price += step * rng.int(1, 3)
      const bidder = uid(must(a.bidders[b % a.bidders.length], 'bidder'))
      const span = Math.min(endsAt.getTime(), now.getTime()) - startsAt.getTime()
      const [bid] = await tx
        .insert(schema.bids)
        .values({ auctionId, userId: bidder, amount: price, createdAt: new Date(startsAt.getTime() + (span * (b + 1)) / (a.bids + 1)) })
        .returning({ id: schema.bids.id })
      last = { id: must(bid, 'bid').id, userId: bidder }
    }
    const winner = a.status === 'ended' ? last : null
    await tx
      .update(schema.auctions)
      .set({
        currentPrice: price,
        bidCount: a.bids,
        winnerId: winner?.userId ?? null,
        winningBidId: winner?.id ?? null,
        paymentDueAt: winner ? new Date(endsAt.getTime() + 10 * DAY) : null,
      })
      .where(sql`${schema.auctions.id} = ${auctionId}`)
    if (winner) {
      // losers get their deposits back once the auction ends
      await tx
        .update(schema.auctionParticipants)
        .set({ depositStatus: 'refunded' })
        .where(sql`${schema.auctionParticipants.auctionId} = ${auctionId} and ${schema.auctionParticipants.userId} <> ${winner.userId}`)
    }
  }

  // realtor: assignments + CRM
  await tx.insert(schema.realtorAssignments).values([
    { realtorId: uid('realtor'), propertyId: pid(3), commissionPercent: 1.5 },
    { realtorId: uid('realtor'), propertyId: pid(9), commissionPercent: 1.5 },
    { realtorId: uid('realtor'), propertyId: pid(14), commissionPercent: 1 },
  ])
  const clients = [
    { fullName: 'Otabek Yo‘ldoshev', phone: '+998931110201', interests: '2–3 xonali kvartira, Yunusobod yoki Mirzo Ulug‘bek', budget: 1_100_000_000, status: 'active' },
    { fullName: 'Kamola Hasanova', phone: '+998931110202', interests: 'Ijaraga 1 xonali, metroga yaqin', budget: 6_000_000, status: 'lead' },
    { fullName: 'Farrux Ismoilov', phone: '+998931110203', interests: 'Hovli uy, Yakkasaroy', budget: 4_500_000_000, status: 'active' },
    { fullName: 'Zarina Aliyeva', phone: '+998931110204', interests: 'Yangi qurilish, ipoteka bilan', budget: 850_000_000, status: 'won' },
    { fullName: 'Islom Tursunov', phone: '+998931110205', interests: 'Tijorat maydoni, Chilonzor', budget: 2_000_000_000, status: 'lost' },
  ] as const
  for (const [i, c] of clients.entries()) {
    const [row] = await tx
      .insert(schema.crmClients)
      .values({ realtorId: uid('realtor'), ...c, createdAt: at(-60 + i * 9) })
      .returning({ id: schema.crmClients.id })
    const clientId = must(row, c.fullName).id
    await tx.insert(schema.crmInteractions).values([
      { clientId, realtorId: uid('realtor'), kind: 'call', note: 'Talablar aniqlashtirildi, mos variantlar yuborildi.', scheduledAt: at(-30 + i * 5), done: true },
      ...(c.status === 'active' || c.status === 'lead'
        ? [{ clientId, realtorId: uid('realtor'), kind: (i % 2 ? 'meeting' : 'showing') as 'meeting' | 'showing', note: 'Obyektni ko‘rsatish uchrashuvi.', scheduledAt: at(1 + i), done: false }]
        : []),
    ])
  }

  // investor: holdings, watchlist, fractional offering
  const house = pseed(24)
  const rental = pseed(18)
  const yunusobodMedian = (() => {
    const perM2 = seeds
      .filter((s) => s.district === LOCATIONS.yunusobod.district && s.type === 'apartment' && s.dealType === 'sale')
      .map((s) => s.price / s.areaM2)
      .sort((a, b) => a - b)
    return roundPrice(perM2[Math.floor(perM2.length / 2)] ?? LOCATIONS.yunusobod.pricePerM2[0], 10_000)
  })()
  const office = pseed(26)
  const totalShares = 1000
  const [offering] = await tx
    .insert(schema.fractionalOfferings)
    .values({
      propertyId: pid(26),
      createdById: uid('company1'),
      totalShares,
      sharesSold: 40,
      pricePerShare: roundPrice(office.price / totalShares, 1000),
      expectedYieldPercent: 14.5,
      status: 'open',
      createdAt: at(-45),
    })
    .returning({ id: schema.fractionalOfferings.id })
  await tx.insert(schema.fractionalShares).values({ offeringId: must(offering, 'offering').id, investorId: uid('investor'), shares: 40, createdAt: at(-30) })
  await tx.insert(schema.holdings).values([
    {
      investorId: uid('investor'),
      propertyId: pid(24),
      title: house.title,
      region: house.region,
      district: house.district,
      areaM2: house.areaM2,
      purchasePrice: house.price,
      purchaseDate: at(-95).toISOString().slice(0, 10),
      expenses: 35_000_000,
    },
    {
      investorId: uid('investor'),
      propertyId: pid(18),
      title: rental.title.replace(' ijaraga', ''),
      region: rental.region,
      district: rental.district,
      areaM2: rental.areaM2,
      purchasePrice: roundPrice(rental.areaM2 * 9_800_000),
      purchaseDate: '2023-04-12',
      expenses: 48_000_000,
    },
    {
      investorId: uid('investor'),
      propertyId: null,
      title: '2 xonali kvartira, Yunusobod',
      region: 'Toshkent shahri',
      district: LOCATIONS.yunusobod.district,
      areaM2: 64,
      purchasePrice: 610_000_000,
      purchaseDate: '2021-09-01',
      expenses: 22_000_000,
      resaleListed: false,
    },
    {
      investorId: uid('investor'),
      propertyId: pid(26),
      title: `${office.title} (ulush)`,
      region: office.region,
      district: office.district,
      areaM2: office.areaM2,
      purchasePrice: 40 * roundPrice(office.price / totalShares, 1000),
      purchaseDate: at(-30).toISOString().slice(0, 10),
      sharePercent: (40 / totalShares) * 100,
    },
  ])
  await tx.insert(schema.watchlist).values([
    { userId: uid('investor'), propertyId: pid(1), thresholdPercent: 5, baselineValue: pseed(1).price, lastCheckedAt: at(-1) },
    { userId: uid('investor'), region: 'Toshkent shahri', district: LOCATIONS.yunusobod.district, thresholdPercent: 3, baselineValue: yunusobodMedian, lastCheckedAt: at(-1) },
  ])

  // buyer activity: favorites, events, a conversation, an appointment
  for (const k of [1, 3, 7, 22]) await tx.insert(schema.favorites).values({ userId: uid('buyer'), propertyId: pid(k), createdAt: at(-k) })
  await tx.insert(schema.propertyEvents).values(
    [1, 2, 3, 4, 7, 9, 22, 33].map((k, i) => ({ userId: uid('buyer'), propertyId: pid(k), kind: (i % 3 === 0 ? 'favorite' : 'view') as 'favorite' | 'view', createdAt: at(-10 + i) })),
  )
  const [conv] = await tx
    .insert(schema.conversations)
    .values({ propertyId: pid(1), buyerId: uid('buyer'), sellerId: uid('company1'), lastMessageAt: at(-1), createdAt: at(-3) })
    .returning({ id: schema.conversations.id })
  const conversationId = must(conv, 'conversation').id
  await tx.insert(schema.messages).values([
    { conversationId, senderId: uid('buyer'), body: 'Assalomu alaykum! Kvartira hali sotuvdami? Ipoteka orqali olish mumkinmi?', createdAt: at(-3), readAt: at(-2.9) },
    { conversationId, senderId: uid('company1'), body: "Va alaykum assalom! Ha, sotuvda. Hamkor banklarimiz orqali ipoteka rasmiylashtirish mumkin, boshlang'ich to'lov 30% dan.", createdAt: at(-1) },
  ])
  await tx.insert(schema.appointments).values({
    propertyId: pid(1),
    requesterId: uid('buyer'),
    hostId: uid('company1'),
    scheduledAt: at(2),
    status: 'confirmed',
    note: 'Shanba kuni soat 11:00 da ko‘rish.',
  })

  // notifications
  await tx.insert(schema.notifications).values([
    { userId: uid('buyer'), kind: 'appointment', title: 'Uchrashuv tasdiqlandi', body: 'Kvartirani ko‘rish uchrashuvi sotuvchi tomonidan tasdiqlandi.', link: '/xaridor', createdAt: at(-1) },
    { userId: uid('buyer'), kind: 'auction', title: 'Auktsion boshlandi', body: `"${pseed(37).title}" lotida savdo boshlandi.`, link: '/auktsion', createdAt: at(-2) },
    { userId: uid('investor'), kind: 'watchlist', title: 'Narx o‘zgarishi', body: `${LOCATIONS.yunusobod.district} bo‘yicha o‘rtacha m² narxi kuzatuvda.`, link: '/investor', createdAt: at(-1) },
    { userId: uid('investor'), kind: 'auction_won', title: 'Siz auktsionda g‘olib bo‘ldingiz', body: "To'lovni muddatida amalga oshiring.", link: '/auktsion', createdAt: at(-9) },
    { userId: uid('company1'), kind: 'moderation', title: 'E’lon tasdiqlandi', body: `"${pseed(1).title}" e'loni moderatsiyadan o'tdi.`, link: '/kompaniya', createdAt: at(-20), readAt: at(-19) },
    { userId: uid('company2'), kind: 'moderation', title: 'E’lon moderatsiyada', body: `"${pseed(5).title}" e'loni ko'rib chiqilmoqda.`, link: '/kompaniya', createdAt: at(-1) },
    { userId: uid('realtor'), kind: 'crm', title: 'Bugungi uchrashuvlar', body: 'Ertaga 2 ta mijoz bilan uchrashuv rejalashtirilgan.', link: '/rieltor', createdAt: at(-0.2) },
    { userId: uid('bank'), kind: 'mortgage', title: 'Yangi ipoteka arizasi', body: 'Yangi uy ipotekasi bo‘yicha ariza kelib tushdi.', link: '/bank', createdAt: at(-2) },
  ])

  await tx.insert(schema.auditLogs).values({ actorId: null, action: 'seed.demo', entityType: 'system', metadata: { properties: seeds.length } })
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  const pool = new Pool({ connectionString: url, max: 2 })
  const db = drizzle(pool, { schema })
  try {
    await ensureAdmin(db)

    if (process.env.SEED_DEMO !== 'true') return
    if (process.env.NODE_ENV === 'production' && process.env.SEED_DEMO_FORCE !== 'true') {
      throw new Error('Refusing to seed demo data with NODE_ENV=production (set SEED_DEMO_FORCE=true to override)')
    }
    const password = process.env.SEED_DEMO_PASSWORD
    if (!password) throw new Error('SEED_DEMO_PASSWORD is required when SEED_DEMO=true')
    const problem = passwordProblem(password)
    if (problem) throw new Error(`SEED_DEMO_PASSWORD ${problem}`)

    const [marker] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(sql`lower(${schema.users.email}) = ${DEMO_MARKER_EMAIL}`)
      .limit(1)
    if (marker) {
      console.log('[seed] demo data already present — nothing to do')
      return
    }
    await db.transaction((tx) => seedDemo(tx, password, new Date()))
    console.log('[seed] demo data created. Logins (password from SEED_DEMO_PASSWORD):')
    for (const u of DEMO_USERS) console.log(`  ${u.role.padEnd(15)} ${u.key}@${DEMO_DOMAIN}`)
  } finally {
    await pool.end()
  }
}

main().catch((err: unknown) => {
  console.error('[seed] failed:', err instanceof Error ? err.message : err)
  process.exitCode = 1
})
