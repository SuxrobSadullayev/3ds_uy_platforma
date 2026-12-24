import 'server-only'
import { and, count, eq, inArray, ne } from 'drizzle-orm'
import { UserError } from '@/lib/action'
import { requirePageUser, requireUser } from '@/lib/auth/rbac'
import type { SessionUser } from '@/lib/auth/session'
import { getDb, schema, type Tx } from '@/lib/db'

export type Organization = typeof schema.organizations.$inferSelect

export async function getOrganization(organizationId: string | null): Promise<Organization | null> {
  if (!organizationId) return null
  const [org] = await getDb().select().from(schema.organizations).where(eq(schema.organizations.id, organizationId)).limit(1)
  return org ?? null
}

/** Company user whose organization is active — required for every write in the company cabinet. */
export async function requireActiveCompany(): Promise<{ user: SessionUser; org: Organization }> {
  const user = await requireUser('company')
  const org = await getOrganization(user.organizationId)
  if (!org || org.type !== 'company') throw new UserError('Hisobingizga qurilish kompaniyasi biriktirilmagan')
  if (org.status !== 'active') throw new UserError("Kompaniya hali administrator tomonidan faollashtirilmagan")
  return { user, org }
}

/** Property owned by the user, locked for update inside `tx`. Throws a user-facing error otherwise. */
export async function lockOwnedProperty(tx: Tx, userId: string, propertyId: string) {
  const [p] = await tx
    .select()
    .from(schema.properties)
    .where(and(eq(schema.properties.id, propertyId), eq(schema.properties.ownerId, userId)))
    .for('update')
    .limit(1)
  if (!p) throw new UserError("E'lon topilmadi")
  return p
}

/** Listings of the organization occupying a plan slot (active or pending), excluding one property. */
export async function occupiedSlots(tx: Tx, organizationId: string, excludeId: string): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(schema.properties)
    .where(
      and(
        eq(schema.properties.organizationId, organizationId),
        inArray(schema.properties.status, ['active', 'pending']),
        ne(schema.properties.id, excludeId),
      ),
    )
  return row?.n ?? 0
}

export type OrgState = 'active' | 'pending' | 'blocked' | 'missing'

/** For cabinet pages: signed-in company user (redirects otherwise) and the organization's state. */
export async function getCompanyPage(): Promise<{ user: SessionUser; org: Organization | null; orgState: OrgState }> {
  const user = await requirePageUser('company')
  const org = await getOrganization(user.organizationId)
  const orgState: OrgState = !org || org.type !== 'company' ? 'missing' : org.status
  return { user, org, orgState }
}
