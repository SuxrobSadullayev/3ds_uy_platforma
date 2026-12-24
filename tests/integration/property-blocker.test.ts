import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { getDb, schema } from '@/lib/db'
import { propertyBlocker } from '@/server/deals/service'

// Runs against a real database (seeded with demo data) only when INTEGRATION_DATABASE_URL is set.
const url = process.env.INTEGRATION_DATABASE_URL

class Rollback extends Error {}

describe.skipIf(!url)('propertyBlocker (integration)', () => {
  it('blocks a property reserved by escrow, a live R2O agreement, or not active', async () => {
    process.env.DATABASE_URL = url
    const db = getDb()
    await expect(
      db.transaction(async (tx) => {
        const [p] = await tx.select().from(schema.properties).where(eq(schema.properties.status, 'active')).limit(1)
        const [buyer] = await tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.role, 'buyer')).limit(1)
        if (!p || !buyer) throw new Error('demo seed missing')
        await tx.delete(schema.deals).where(eq(schema.deals.propertyId, p.id))
        await tx.delete(schema.r2oAgreements).where(eq(schema.r2oAgreements.propertyId, p.id))
        expect(await propertyBlocker(tx, p.id)).toBeNull()

        const base = { propertyId: p.id, buyerId: buyer.id, sellerId: p.ownerId, amount: p.price, commissionPercent: 1, commissionAmount: 0 }
        const [d] = await tx.insert(schema.deals).values({ ...base, status: 'escrow_funded' }).returning({ id: schema.deals.id })
        expect(await propertyBlocker(tx, p.id)).toMatch(/boshqa xaridor/)
        expect(await propertyBlocker(tx, p.id, d!.id)).toBeNull()
        await tx.delete(schema.deals).where(eq(schema.deals.id, d!.id))

        await tx.insert(schema.r2oAgreements).values({
          propertyId: p.id, tenantId: buyer.id, sellerId: p.ownerId, lockedPrice: p.price, monthlyPayment: 1_000_000, equityPercent: 50, termMonths: 12, startDate: '2026-12-01', status: 'active',
        })
        expect(await propertyBlocker(tx, p.id)).toMatch(/Rent-to-Own/)

        await tx.update(schema.properties).set({ status: 'sold' }).where(eq(schema.properties.id, p.id))
        expect(await propertyBlocker(tx, p.id)).toMatch(/sotuvda emas/)
        throw new Rollback()
      }),
    ).rejects.toBeInstanceOf(Rollback)
  })
})
