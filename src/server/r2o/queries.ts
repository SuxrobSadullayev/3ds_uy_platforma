import { outer } from '@/lib/db/sql'
import 'server-only'
import { and, asc, desc, eq, inArray, isNotNull, or, sql } from 'drizzle-orm'
import type { SessionUser } from '@/lib/auth/session'
import { getDb, schema } from '@/lib/db'
import { publicMediaUrl } from '@/lib/services/storage'

const { properties, propertyMedia, r2oAgreements, r2oInstallments, users, payments } = schema

export type R2oStatus = (typeof schema.r2oStatus.enumValues)[number]
export const LIVE_R2O_STATUSES: R2oStatus[] = ['active', 'extended']

const busy = sql`exists (select 1 from ${r2oAgreements} a where a.property_id = ${properties.id} and a.status in ('active', 'extended'))`

/** Active R2O listings that are not already under an active agreement. */
export async function r2oListings(limit = 24) {
  const rows = await getDb()
    .select({
      id: properties.id,
      title: properties.title,
      price: properties.price,
      region: properties.region,
      district: properties.district,
      areaM2: properties.areaM2,
      rooms: properties.rooms,
      monthly: properties.r2oMonthlyPayment,
      minMonths: properties.r2oMinMonths,
      priceLockUntil: properties.r2oPriceLockUntil,
      cover: sql<string | null>`(select m.storage_key from ${propertyMedia} m where m.property_id = ${outer(properties.id)} and m.kind = 'image' order by m.sort_order limit 1)`,
    })
    .from(properties)
    .where(and(eq(properties.status, 'active'), eq(properties.r2oEnabled, true), isNotNull(properties.r2oMonthlyPayment), sql`not ${busy}`))
    .orderBy(desc(properties.publishedAt))
    .limit(limit)
  return rows.map((r) => ({ ...r, coverUrl: r.cover ? publicMediaUrl(r.cover) : null }))
}

/** A listing open for R2O applications, or null. */
export async function r2oProperty(id: string) {
  const [row] = await getDb()
    .select({
      id: properties.id,
      ownerId: properties.ownerId,
      title: properties.title,
      price: properties.price,
      dealType: properties.dealType,
      region: properties.region,
      district: properties.district,
      monthly: properties.r2oMonthlyPayment,
      minMonths: properties.r2oMinMonths,
      priceLockUntil: properties.r2oPriceLockUntil,
      buybackTerms: properties.r2oBuybackTerms,
      busy: sql<boolean>`${busy}`,
    })
    .from(properties)
    .where(and(eq(properties.id, id), eq(properties.status, 'active'), eq(properties.r2oEnabled, true), isNotNull(properties.r2oMonthlyPayment)))
    .limit(1)
  return row ?? null
}

const paidCount = sql<number>`(select count(*)::int from ${r2oInstallments} i where i.agreement_id = ${r2oAgreements.id} and i.status = 'paid')`
const overdueCount = sql<number>`(select count(*)::int from ${r2oInstallments} i where i.agreement_id = ${r2oAgreements.id} and i.status = 'overdue')`
const nextDue = sql<string | null>`(select min(i.due_date)::text from ${r2oInstallments} i where i.agreement_id = ${r2oAgreements.id} and i.status <> 'paid')`

function listAgreements(where: ReturnType<typeof eq>) {
  return getDb()
    .select({
      agreement: r2oAgreements,
      propertyTitle: properties.title,
      tenantName: sql<string>`(select full_name from ${users} where id = ${r2oAgreements.tenantId})`,
      sellerName: sql<string>`(select full_name from ${users} where id = ${r2oAgreements.sellerId})`,
      paidCount,
      overdueCount,
      nextDue,
    })
    .from(r2oAgreements)
    .innerJoin(properties, eq(properties.id, r2oAgreements.propertyId))
    .where(where)
    .orderBy(desc(r2oAgreements.createdAt))
    .limit(500)
}

export const tenantAgreements = (userId: string) => listAgreements(eq(r2oAgreements.tenantId, userId))
export const sellerAgreements = (userId: string) => listAgreements(eq(r2oAgreements.sellerId, userId))

/** Agreement with its parties, installments and the tenant's payments; null unless the user is a party (or super admin). */
export async function agreementDetail(id: string, user: SessionUser) {
  const db = getDb()
  const [row] = await db
    .select({ agreement: r2oAgreements, property: properties })
    .from(r2oAgreements)
    .innerJoin(properties, eq(properties.id, r2oAgreements.propertyId))
    .where(eq(r2oAgreements.id, id))
    .limit(1)
  if (!row) return null
  const a = row.agreement
  if (a.tenantId !== user.id && a.sellerId !== user.id && user.role !== 'super_admin') return null
  const [parties, installments] = await Promise.all([
    db
      .select({ id: users.id, fullName: users.fullName, phone: users.phone, email: users.email, kycStatus: users.kycStatus })
      .from(users)
      .where(or(eq(users.id, a.tenantId), eq(users.id, a.sellerId))),
    db.select().from(r2oInstallments).where(eq(r2oInstallments.agreementId, a.id)).orderBy(asc(r2oInstallments.seq)),
  ])
  const ids = installments.map((i) => i.id)
  const paymentRows =
    ids.length === 0
      ? []
      : await db
          .select({ id: payments.id, referenceId: payments.referenceId, amount: payments.amount, provider: payments.provider, status: payments.status, paidAt: payments.paidAt, createdAt: payments.createdAt })
          .from(payments)
          .where(and(eq(payments.purpose, 'r2o_installment'), inArray(payments.referenceId, ids)))
          .orderBy(desc(payments.createdAt))
  return {
    agreement: a,
    property: row.property,
    tenant: parties.find((p) => p.id === a.tenantId) ?? null,
    seller: parties.find((p) => p.id === a.sellerId) ?? null,
    installments,
    payments: paymentRows.map((p) => ({ ...p, seq: installments.find((i) => i.id === p.referenceId)?.seq ?? null })),
    isTenant: a.tenantId === user.id,
    isSeller: a.sellerId === user.id || user.role === 'super_admin',
  }
}
