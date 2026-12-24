import 'server-only'
import { and, avg, count, desc, eq, inArray, sql } from 'drizzle-orm'
import type { SessionUser } from '@/lib/auth/session'
import { getDb, schema } from '@/lib/db'
import type { MortgageStatus } from '@/lib/mortgage/rules'

const { organizations, mortgageProducts, mortgageApplications, users, properties } = schema

export type BankOrg = typeof organizations.$inferSelect

/** The bank organization of a user, or null when the user has none. */
export async function getBankOrg(user: SessionUser): Promise<BankOrg | null> {
  if (!user.organizationId) return null
  const [org] = await getDb()
    .select()
    .from(organizations)
    .where(and(eq(organizations.id, user.organizationId), eq(organizations.type, 'bank')))
    .limit(1)
  return org ?? null
}

export async function listProducts(orgId: string) {
  return getDb().select().from(mortgageProducts).where(eq(mortgageProducts.organizationId, orgId)).orderBy(desc(mortgageProducts.createdAt))
}

export async function listApplications(orgId: string, status?: MortgageStatus) {
  const conds = [eq(mortgageProducts.organizationId, orgId)]
  if (status) conds.push(eq(mortgageApplications.status, status))
  return getDb()
    .select({
      id: mortgageApplications.id,
      status: mortgageApplications.status,
      propertyPrice: mortgageApplications.propertyPrice,
      downPayment: mortgageApplications.downPayment,
      termMonths: mortgageApplications.termMonths,
      monthlyIncome: mortgageApplications.monthlyIncome,
      createdAt: mortgageApplications.createdAt,
      productName: mortgageProducts.name,
      productRate: mortgageProducts.annualRatePercent,
      applicantName: users.fullName,
    })
    .from(mortgageApplications)
    .innerJoin(mortgageProducts, eq(mortgageProducts.id, mortgageApplications.productId))
    .innerJoin(users, eq(users.id, mortgageApplications.applicantId))
    .where(and(...conds))
    .orderBy(desc(mortgageApplications.createdAt))
    .limit(500)
}

export async function getApplication(orgId: string, id: string) {
  const [row] = await getDb()
    .select({
      application: mortgageApplications,
      product: mortgageProducts,
      applicant: { id: users.id, fullName: users.fullName, phone: users.phone, email: users.email, kycStatus: users.kycStatus },
      property: { id: properties.id, title: properties.title, region: properties.region, district: properties.district, address: properties.address, price: properties.price },
    })
    .from(mortgageApplications)
    .innerJoin(mortgageProducts, eq(mortgageProducts.id, mortgageApplications.productId))
    .innerJoin(users, eq(users.id, mortgageApplications.applicantId))
    .leftJoin(properties, eq(properties.id, mortgageApplications.propertyId))
    .where(and(eq(mortgageApplications.id, id), eq(mortgageProducts.organizationId, orgId)))
    .limit(1)
  return row ?? null
}

export async function bankStats(orgId: string) {
  const db = getDb()
  const scope = sql`${mortgageApplications.productId} in (select id from ${mortgageProducts} where organization_id = ${orgId})`
  const [byStatus, [agg]] = await Promise.all([
    db.select({ status: mortgageApplications.status, n: count() }).from(mortgageApplications).where(scope).groupBy(mortgageApplications.status),
    db
      .select({
        approvedVolume: sql<number>`coalesce(sum(${mortgageApplications.propertyPrice} - ${mortgageApplications.downPayment}) filter (where ${mortgageApplications.status} = 'approved'), 0)::bigint`.mapWith(Number),
        avgHours: avg(sql`extract(epoch from (${mortgageApplications.decidedAt} - ${mortgageApplications.createdAt})) / 3600`).mapWith(Number),
      })
      .from(mortgageApplications)
      .where(and(scope, inArray(mortgageApplications.status, ['approved', 'rejected']))),
  ])
  const counts: Record<MortgageStatus, number> = { submitted: 0, reviewing: 0, pre_approved: 0, approved: 0, rejected: 0, withdrawn: 0 }
  for (const r of byStatus) counts[r.status] = r.n
  const decided = counts.approved + counts.rejected
  return {
    counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
    approvalRate: decided > 0 ? counts.approved / decided : null,
    approvedVolume: agg?.approvedVolume ?? 0,
    avgProcessingHours: agg?.avgHours ?? null,
  }
}

export async function productReport(orgId: string) {
  return getDb()
    .select({
      id: mortgageProducts.id,
      name: mortgageProducts.name,
      applications: sql<number>`count(${mortgageApplications.id})::int`,
      approved: sql<number>`count(*) filter (where ${mortgageApplications.status} = 'approved')::int`,
      rejected: sql<number>`count(*) filter (where ${mortgageApplications.status} = 'rejected')::int`,
      volume: sql<number>`coalesce(sum(${mortgageApplications.propertyPrice} - ${mortgageApplications.downPayment}) filter (where ${mortgageApplications.status} = 'approved'), 0)::bigint`.mapWith(Number),
    })
    .from(mortgageProducts)
    .leftJoin(mortgageApplications, eq(mortgageApplications.productId, mortgageProducts.id))
    .where(eq(mortgageProducts.organizationId, orgId))
    .groupBy(mortgageProducts.id, mortgageProducts.name)
    .orderBy(desc(sql`count(${mortgageApplications.id})`))
}

const appMonth = sql<string>`to_char(${mortgageApplications.createdAt} at time zone 'Asia/Tashkent', 'YYYY-MM')`

export async function monthlyApplications(orgId: string) {
  return getDb()
    .select({
      month: appMonth,
      applications: count(),
      approved: sql<number>`count(*) filter (where ${mortgageApplications.status} = 'approved')::int`,
    })
    .from(mortgageApplications)
    .innerJoin(mortgageProducts, eq(mortgageProducts.id, mortgageApplications.productId))
    .where(and(eq(mortgageProducts.organizationId, orgId), sql`${mortgageApplications.createdAt} >= now() - interval '12 months'`))
    .groupBy(appMonth)
    .orderBy(appMonth)
}
