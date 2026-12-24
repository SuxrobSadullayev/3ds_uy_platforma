import 'server-only'
import { and, desc, eq, inArray, or } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { getDb, schema } from '@/lib/db'
import { listDocuments } from '@/server/documents/service'
import { dealRole, type DealRole } from './state'

const buyer = alias(schema.users, 'buyer')
const seller = alias(schema.users, 'seller')
const realtor = alias(schema.users, 'realtor')

/** Deals where the user is buyer, seller or realtor, newest first. */
export async function listMyDeals(userId: string) {
  const rows = await getDb()
    .select({
      deal: schema.deals,
      propertyTitle: schema.properties.title,
      propertyRegion: schema.properties.region,
    })
    .from(schema.deals)
    .innerJoin(schema.properties, eq(schema.deals.propertyId, schema.properties.id))
    .where(or(eq(schema.deals.buyerId, userId), eq(schema.deals.sellerId, userId), eq(schema.deals.realtorId, userId)))
    .orderBy(desc(schema.deals.createdAt))
    .limit(200)
  return rows.map((r) => ({ ...r, role: dealRole(r.deal, userId, false) as Exclude<DealRole, 'admin'> }))
}

export type DealDetail = NonNullable<Awaited<ReturnType<typeof getDealForUser>>>

/** Full deal view for a party (or super admin); null when not found or not allowed. */
export async function getDealForUser(dealId: string, user: { id: string; role: string }) {
  const db = getDb()
  const [row] = await db
    .select({
      deal: schema.deals,
      property: schema.properties,
      buyer: { id: buyer.id, fullName: buyer.fullName, phone: buyer.phone, email: buyer.email, kycStatus: buyer.kycStatus },
      seller: { id: seller.id, fullName: seller.fullName, phone: seller.phone, email: seller.email, kycStatus: seller.kycStatus },
      realtor: { id: realtor.id, fullName: realtor.fullName, phone: realtor.phone },
    })
    .from(schema.deals)
    .innerJoin(schema.properties, eq(schema.deals.propertyId, schema.properties.id))
    .innerJoin(buyer, eq(schema.deals.buyerId, buyer.id))
    .innerJoin(seller, eq(schema.deals.sellerId, seller.id))
    .leftJoin(realtor, eq(schema.deals.realtorId, realtor.id))
    .where(eq(schema.deals.id, dealId))
    .limit(1)
  if (!row) return null
  const role = dealRole(row.deal, user.id, user.role === 'super_admin')
  if (!role) return null
  const [documents, payments] = await Promise.all([
    listDocuments(dealId),
    db
      .select({
        id: schema.payments.id,
        userId: schema.payments.userId,
        amount: schema.payments.amount,
        provider: schema.payments.provider,
        status: schema.payments.status,
        paidAt: schema.payments.paidAt,
        createdAt: schema.payments.createdAt,
      })
      .from(schema.payments)
      .where(and(eq(schema.payments.purpose, 'deal_escrow'), eq(schema.payments.referenceId, dealId), inArray(schema.payments.status, ['paid', 'refunded', 'pending'])))
      .orderBy(desc(schema.payments.createdAt)),
  ])
  return { ...row, role, documents, payments }
}
