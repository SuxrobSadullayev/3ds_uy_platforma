'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { action, formAction, UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { verifyPassword } from '@/lib/auth/password'
import { requireUser } from '@/lib/auth/rbac'
import { clientInfo } from '@/lib/auth/session'
import { sign } from '@/lib/crypto'
import { getDb, schema, type Tx } from '@/lib/db'
import { SIGNABLE_KINDS } from '@/lib/documents/templates'
import { rateLimit } from '@/lib/rate-limit'
import { uuid } from '@/lib/validation/common'
import { onDealDocumentSigned } from '@/server/deals/service'
import { documentAccess, type DocumentRow } from './service'
import { certificateMatchesName, verifyAttachedPkcs7 } from './eimzo'

type Signer = { id: string }

/** Common checks + insert of a signature, then the owning module's state hook. Runs in one transaction. */
async function recordSignature(
  tx: Tx,
  documentId: string,
  user: Signer,
  method: 'platform' | 'eimzo',
  makeSignature: (doc: DocumentRow, signedAt: Date) => string,
  meta: Record<string, unknown> = {},
): Promise<DocumentRow> {
  const [doc] = await tx.select().from(schema.documents).where(eq(schema.documents.id, documentId)).for('update').limit(1)
  if (!doc) throw new UserError('Hujjat topilmadi')
  if (!SIGNABLE_KINDS.includes(doc.kind)) throw new UserError('Bu hujjat imzolanmaydi')
  const access = await documentAccess(tx, doc)
  if (!access?.signers.includes(user.id)) throw new UserError('Siz bu hujjatni imzolay olmaysiz')
  if (doc.kind === 'sale_contract') {
    const [deal] = await tx.select({ status: schema.deals.status }).from(schema.deals).where(eq(schema.deals.id, doc.referenceId)).limit(1)
    if (deal && deal.status !== 'escrow_funded') throw new UserError("Shartnomani faqat escrow to'langandan so'ng va bitim yakunlanmasdan imzolash mumkin")
  }
  const signedAt = new Date()
  const { ip } = await clientInfo()
  const inserted = await tx
    .insert(schema.documentSignatures)
    .values({ documentId: doc.id, userId: user.id, method, signature: makeSignature(doc, signedAt), ip, signedAt })
    .onConflictDoNothing()
    .returning({ id: schema.documentSignatures.id })
  if (inserted.length === 0) throw new UserError('Siz bu hujjatni allaqachon imzolagansiz')
  await audit({ actorId: user.id, action: 'document.sign', entityType: 'document', entityId: doc.id, metadata: { method, kind: doc.kind, sha256: doc.sha256, ...meta } }, tx)
  await onDealDocumentSigned(tx, doc, user.id)
  return doc
}

function revalidateFor(doc: DocumentRow) {
  revalidatePath(`/bitimlar/${doc.referenceId}`)
  revalidatePath(`/bitimlar/hujjat/${doc.id}`)
}

/** Platform signature: the user re-enters the password; signature = HMAC(sha256 | userId | timestamp). */
export const signWithPassword = formAction(z.object({ documentId: uuid, password: z.string().min(1, 'Parolni kiriting').max(128) }), async ({ documentId, password }) => {
  const user = await requireUser()
  if (!(await rateLimit(`doc:sign:${user.id}`, 5, 600))) throw new UserError("Juda ko'p urinish. 10 daqiqadan so'ng qayta urinib ko'ring")
  const [row] = await getDb().select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, user.id)).limit(1)
  if (!row || !(await verifyPassword(row.hash, password))) throw new UserError("Parol noto'g'ri")
  const doc = await getDb().transaction((tx) =>
    recordSignature(tx, documentId, user, 'platform', (d, at) => sign(`${d.sha256}|${user.id}|${at.toISOString()}`)),
  )
  revalidateFor(doc)
})

const EIMZO_ERRORS = {
  not_configured: 'E-IMZO tekshiruv serveri sozlanmagan',
  unreachable: "E-IMZO serveri bilan bog'lanib bo'lmadi. Keyinroq urinib ko'ring",
  invalid_signature: 'E-IMZO imzosi yoki sertifikati yaroqsiz',
  content_mismatch: 'Imzo boshqa hujjatga tegishli',
} as const

/** E-IMZO signature: attached PKCS#7 over the document's sha256, verified by the E-IMZO server. */
export const signWithEimzo = action(z.object({ documentId: uuid, pkcs7: z.string().min(100).max(200_000).regex(/^[A-Za-z0-9+/=\s]+$/) }), async ({ documentId, pkcs7 }) => {
  const user = await requireUser()
  if (!(await rateLimit(`doc:eimzo:${user.id}`, 10, 600))) throw new UserError("Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring")
  const [doc0] = await getDb().select({ sha256: schema.documents.sha256 }).from(schema.documents).where(eq(schema.documents.id, documentId)).limit(1)
  if (!doc0) throw new UserError('Hujjat topilmadi')
  const { ip } = await clientInfo()
  const cleaned = pkcs7.replace(/\s+/g, '')
  const v = await verifyAttachedPkcs7(cleaned, doc0.sha256, ip)
  if (!v.ok) throw new UserError(EIMZO_ERRORS[v.reason])
  const [holder] = await getDb().select({ fullName: schema.users.fullName, kycStatus: schema.users.kycStatus }).from(schema.users).where(eq(schema.users.id, user.id)).limit(1)
  if (holder?.kycStatus !== 'verified') throw new UserError("E-IMZO bilan imzolash uchun avval shaxsingizni tasdiqlang (KYC)")
  if (!certificateMatchesName(v.subjectName, holder.fullName)) throw new UserError("E-IMZO sertifikati egasi akkaunt egasiga mos emas")
  const doc = await getDb().transaction((tx) =>
    recordSignature(tx, documentId, user, 'eimzo', (d) => {
      // Body cannot change (no update path), but guard against a race with a regenerated document anyway.
      if (d.sha256 !== doc0.sha256) throw new UserError('Imzo boshqa hujjatga tegishli')
      return cleaned
    }, { certificate: v.subjectName, serialNumber: v.serialNumber }),
  )
  revalidateFor(doc)
})
