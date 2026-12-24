import 'server-only'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { getDb, schema } from '@/lib/db'

const { mortgageProducts, mortgageApplications, organizations, properties, auditLogs } = schema

/** Active products of active banks, cheapest rate first. */
export async function activeProducts() {
  return getDb()
    .select({
      id: mortgageProducts.id,
      name: mortgageProducts.name,
      annualRatePercent: mortgageProducts.annualRatePercent,
      maxTermMonths: mortgageProducts.maxTermMonths,
      minDownPaymentPercent: mortgageProducts.minDownPaymentPercent,
      maxAmount: mortgageProducts.maxAmount,
      bankName: organizations.name,
    })
    .from(mortgageProducts)
    .innerJoin(organizations, eq(organizations.id, mortgageProducts.organizationId))
    .where(and(eq(mortgageProducts.active, true), eq(organizations.status, 'active'), eq(organizations.type, 'bank')))
    .orderBy(asc(mortgageProducts.annualRatePercent), asc(organizations.name))
}

export type PublicProduct = Awaited<ReturnType<typeof activeProducts>>[number]

/** Active sale listing for prefilling the application; price always comes from the DB. */
export async function mortgageProperty(id: string) {
  const [row] = await getDb()
    .select({ id: properties.id, title: properties.title, price: properties.price, region: properties.region, district: properties.district })
    .from(properties)
    .where(and(eq(properties.id, id), eq(properties.status, 'active'), eq(properties.dealType, 'sale')))
    .limit(1)
  return row ?? null
}

export async function myApplications(userId: string) {
  const db = getDb()
  const apps = await db
    .select({
      id: mortgageApplications.id,
      status: mortgageApplications.status,
      propertyPrice: mortgageApplications.propertyPrice,
      downPayment: mortgageApplications.downPayment,
      termMonths: mortgageApplications.termMonths,
      monthlyIncome: mortgageApplications.monthlyIncome,
      approvedRatePercent: mortgageApplications.approvedRatePercent,
      decisionNote: mortgageApplications.decisionNote,
      createdAt: mortgageApplications.createdAt,
      productName: mortgageProducts.name,
      productRate: mortgageProducts.annualRatePercent,
      bankName: organizations.name,
      propertyId: properties.id,
      propertyTitle: properties.title,
    })
    .from(mortgageApplications)
    .innerJoin(mortgageProducts, eq(mortgageProducts.id, mortgageApplications.productId))
    .innerJoin(organizations, eq(organizations.id, mortgageProducts.organizationId))
    .leftJoin(properties, eq(properties.id, mortgageApplications.propertyId))
    .where(eq(mortgageApplications.applicantId, userId))
    .orderBy(desc(mortgageApplications.createdAt))
  const ids = apps.map((a) => a.id)
  const events =
    ids.length === 0
      ? []
      : await db
          .select({ entityId: auditLogs.entityId, action: auditLogs.action, at: auditLogs.createdAt })
          .from(auditLogs)
          .where(and(eq(auditLogs.entityType, 'mortgage_application'), inArray(auditLogs.entityId, ids)))
          .orderBy(asc(auditLogs.createdAt))
  return apps.map((a) => ({
    ...a,
    timeline: events.filter((e) => e.entityId === a.id).map((e) => ({ status: e.action.replace(/^mortgage\./, ''), at: e.at })),
  }))
}
