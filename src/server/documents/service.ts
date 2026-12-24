import 'server-only'
import { and, asc, desc, eq } from 'drizzle-orm'
import { getDb, schema, type Tx } from '@/lib/db'
import { sha256 } from '@/lib/crypto'
import type { Db } from '@/lib/db'
import { renderDocument, type DocParty, type DocProperty, type DocumentDataMap, type DocumentKind } from '@/lib/documents/templates'
import { dictionaries } from '@/lib/i18n/dictionaries'

export type DocumentRow = typeof schema.documents.$inferSelect
export type SignatureRow = typeof schema.documentSignatures.$inferSelect

/**
 * Renders a document template, stores it with the sha256 of its body and returns the row.
 * Other modules (auction, r2o) call this inside their own transaction.
 */
export async function generateDocument<K extends DocumentKind>(
  tx: Tx,
  input: { kind: K; referenceId: string; data: DocumentDataMap[K] },
): Promise<DocumentRow> {
  const { title, body } = renderDocument(input.kind, input.data)
  const [doc] = await tx
    .insert(schema.documents)
    .values({ kind: input.kind, referenceId: input.referenceId, title, body, sha256: sha256(body) })
    .returning()
  if (!doc) throw new Error('document insert returned nothing')
  return doc
}

/** Party block for a template: name, contacts, organization; passport last4 only when KYC is verified. */
export async function loadDocParty(db: Tx | Db, userId: string): Promise<DocParty> {
  const [u] = await db
    .select({ user: schema.users, org: schema.organizations })
    .from(schema.users)
    .leftJoin(schema.organizations, eq(schema.users.organizationId, schema.organizations.id))
    .where(eq(schema.users.id, userId))
    .limit(1)
  if (!u) throw new Error(`User ${userId} not found`)
  let passportLast4: string | null = null
  if (u.user.kycStatus === 'verified') {
    const [kyc] = await db
      .select({ last4: schema.kycSubmissions.documentLast4 })
      .from(schema.kycSubmissions)
      .where(and(eq(schema.kycSubmissions.userId, userId), eq(schema.kycSubmissions.status, 'verified')))
      .orderBy(desc(schema.kycSubmissions.createdAt))
      .limit(1)
    passportLast4 = kyc?.last4 ?? null
  }
  return {
    fullName: u.user.fullName,
    passportLast4,
    phone: u.user.phone,
    email: u.user.email,
    organization: u.org ? { name: u.org.name, tin: u.org.tin } : null,
  }
}

export function toDocProperty(p: typeof schema.properties.$inferSelect): DocProperty {
  return {
    title: p.title,
    typeLabel: dictionaries.uz.common.propertyTypes[p.type],
    region: p.region,
    district: p.district,
    address: p.address,
    cadastralNumber: p.cadastralNumber,
    areaM2: p.areaM2,
    rooms: p.rooms,
    floor: p.floor,
    totalFloors: p.totalFloors,
  }
}

export type DocumentAccess = {
  /** users whose signature the document needs */
  signers: string[]
  /** users who may read it (signers included) */
  viewers: string[]
  /** where the parties manage the underlying agreement */
  link: string
}

/** Who may view / sign a document, resolved from the deal, R2O agreement or auction it belongs to. */
export async function documentAccess(db: Tx | Db, doc: Pick<DocumentRow, 'kind' | 'referenceId'>): Promise<DocumentAccess | null> {
  const [deal] = await db.select().from(schema.deals).where(eq(schema.deals.id, doc.referenceId)).limit(1)
  if (deal) {
    const signers = [deal.buyerId, deal.sellerId]
    return { signers, viewers: deal.realtorId ? [...signers, deal.realtorId] : signers, link: `/bitimlar/${deal.id}` }
  }
  const [r2o] = await db.select().from(schema.r2oAgreements).where(eq(schema.r2oAgreements.id, doc.referenceId)).limit(1)
  if (r2o) {
    const signers = [r2o.tenantId, r2o.sellerId]
    return { signers, viewers: signers, link: `/rent-to-own/${r2o.id}` }
  }
  const [auction] = await db.select().from(schema.auctions).where(eq(schema.auctions.id, doc.referenceId)).limit(1)
  if (auction) {
    const signers = auction.winnerId ? [auction.createdById, auction.winnerId] : [auction.createdById]
    return { signers, viewers: signers, link: `/auktsion/${auction.id}` }
  }
  return null
}

export async function listDocuments(referenceId: string): Promise<{ doc: Omit<DocumentRow, 'body'>; signatures: SignatureRow[] }[]> {
  const db = getDb()
  const docs = await db
    .select({
      id: schema.documents.id,
      kind: schema.documents.kind,
      referenceId: schema.documents.referenceId,
      title: schema.documents.title,
      sha256: schema.documents.sha256,
      createdAt: schema.documents.createdAt,
    })
    .from(schema.documents)
    .where(eq(schema.documents.referenceId, referenceId))
    .orderBy(asc(schema.documents.createdAt))
  if (docs.length === 0) return []
  const sigs = await db
    .select()
    .from(schema.documentSignatures)
    .innerJoin(schema.documents, eq(schema.documentSignatures.documentId, schema.documents.id))
    .where(eq(schema.documents.referenceId, referenceId))
  return docs.map((doc) => ({ doc, signatures: sigs.filter((s) => s.document_signatures.documentId === doc.id).map((s) => s.document_signatures) }))
}

/** A document with its signatures, or null when the user may not see it (parties and super admins only). */
export async function getDocumentForUser(
  documentId: string,
  user: { id: string; role: string },
): Promise<{ doc: DocumentRow; signatures: (SignatureRow & { fullName: string })[]; access: DocumentAccess } | null> {
  const db = getDb()
  const [doc] = await db.select().from(schema.documents).where(eq(schema.documents.id, documentId)).limit(1)
  if (!doc) return null
  const access = await documentAccess(db, doc)
  if (!access) return null
  if (!access.viewers.includes(user.id) && user.role !== 'super_admin') return null
  const signatures = await db
    .select({ sig: schema.documentSignatures, fullName: schema.users.fullName })
    .from(schema.documentSignatures)
    .innerJoin(schema.users, eq(schema.documentSignatures.userId, schema.users.id))
    .where(eq(schema.documentSignatures.documentId, doc.id))
    .orderBy(asc(schema.documentSignatures.signedAt))
  return { doc, signatures: signatures.map((s) => ({ ...s.sig, fullName: s.fullName })), access }
}

/** Plain-text export: the signed body followed by the signature list. */
export function documentAsText(doc: DocumentRow, signatures: (SignatureRow & { fullName: string })[]): string {
  const lines = [
    doc.body,
    '',
    '────────────────────────────────────────',
    `Hujjat ID: ${doc.id}`,
    `SHA-256: ${doc.sha256}`,
    'Elektron imzolar:',
    ...(signatures.length === 0
      ? ['  (hali imzolanmagan)']
      : signatures.map((s) => `  ${s.fullName} — ${s.method === 'eimzo' ? 'E-IMZO' : 'platforma imzosi'}, ${s.signedAt.toISOString()}`)),
  ]
  return lines.join('\n')
}
