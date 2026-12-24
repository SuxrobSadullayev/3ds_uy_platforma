import 'server-only'
import { and, count, eq, max } from 'drizzle-orm'
import { z } from 'zod'
import { UserError } from '@/lib/action'
import { audit } from '@/lib/audit'
import { MAX_MEDIA_PER_PROPERTY, MEDIA_KINDS, type MediaItem } from '@/lib/company/media'
import { getDb, schema } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'
import { deleteObject, newStorageKey, publicMediaUrl, sniffMatches, validateUpload } from '@/lib/services/storage'
import { lockOwnedProperty, requireActiveCompany } from '@/server/company/context'
import { isS3, objectSize, presignPut, readHead } from './objects'
import { issueUploadToken, readUploadToken } from './token'

export const beginSchema = z.object({
  propertyId: z.string().uuid(),
  kind: z.enum(MEDIA_KINDS),
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(100),
  size: z.number().int().positive(),
})

export const completeSchema = z.object({ uploadId: z.string().min(10).max(2000) })

/** Media can be managed on listings that are not closed. */
const EDITABLE = new Set(['draft', 'pending', 'active', 'rejected'])

export type UploadTicket = { uploadId: string; url: string; method: 'PUT'; headers: Record<string, string>; expiresAt: number }

export async function beginUpload(input: z.infer<typeof beginSchema>): Promise<UploadTicket> {
  const { user } = await requireActiveCompany()
  if (!(await rateLimit(`upload:${user.id}`, 120, 3600))) throw new UserError("Juda ko'p yuklash so'rovi. Birozdan so'ng urinib ko'ring")

  const invalid = validateUpload(input.kind, input.mimeType, input.size)
  if (invalid) throw new UserError(invalid)

  const db = getDb()
  const [property] = await db
    .select({ id: schema.properties.id, status: schema.properties.status })
    .from(schema.properties)
    .where(and(eq(schema.properties.id, input.propertyId), eq(schema.properties.ownerId, user.id)))
    .limit(1)
  if (!property) throw new UserError("E'lon topilmadi")
  if (!EDITABLE.has(property.status)) throw new UserError("Yopilgan e'longa media qo'shib bo'lmaydi")

  const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(schema.propertyMedia).where(eq(schema.propertyMedia.propertyId, property.id))
  if (n >= MAX_MEDIA_PER_PROPERTY) throw new UserError(`Bitta e'longa ko'pi bilan ${MAX_MEDIA_PER_PROPERTY} ta fayl yuklash mumkin`)

  const key = newStorageKey('media', input.mimeType)
  const { token, expiresAt } = issueUploadToken({ u: user.id, p: property.id, k: input.kind, key, m: input.mimeType, s: input.size })
  const url = isS3() ? await presignPut(key, input.mimeType, input.size) : `/api/uploads/local/${token}`
  return { uploadId: token, url, method: 'PUT', headers: { 'Content-Type': input.mimeType }, expiresAt }
}

export async function completeUpload(input: z.infer<typeof completeSchema>): Promise<MediaItem> {
  const { user } = await requireActiveCompany()
  const intent = readUploadToken(input.uploadId, 'complete')
  if (!intent || intent.u !== user.id) throw new UserError("Yuklash sessiyasi yaroqsiz yoki muddati o'tgan")

  const size = await objectSize(intent.key)
  if (size === null) throw new UserError('Fayl omborga yetib kelmadi. Qayta yuklang')
  const reject = async (message: string): Promise<never> => {
    await deleteObject(intent.key).catch((err: unknown) => console.error('[uploads] cleanup failed', err))
    throw new UserError(message)
  }
  if (size !== intent.s) await reject("Fayl to'liq yuklanmadi. Qayta urinib ko'ring")
  if (!sniffMatches(intent.m, await readHead(intent.key))) await reject("Fayl mazmuni uning turiga mos emas")

  const media = await getDb().transaction(async (tx) => {
    const property = await lockOwnedProperty(tx, user.id, intent.p)
    if (!EDITABLE.has(property.status)) throw new UserError("Yopilgan e'longa media qo'shib bo'lmaydi")

    // Idempotent: a retried completion returns the row created the first time.
    const [existing] = await tx
      .select()
      .from(schema.propertyMedia)
      .where(and(eq(schema.propertyMedia.propertyId, property.id), eq(schema.propertyMedia.storageKey, intent.key)))
      .limit(1)
    if (existing) return existing

    const [agg] = await tx
      .select({ n: count(), last: max(schema.propertyMedia.sortOrder) })
      .from(schema.propertyMedia)
      .where(eq(schema.propertyMedia.propertyId, property.id))
    if ((agg?.n ?? 0) >= MAX_MEDIA_PER_PROPERTY) throw new UserError(`Bitta e'longa ko'pi bilan ${MAX_MEDIA_PER_PROPERTY} ta fayl yuklash mumkin`)

    const [row] = await tx
      .insert(schema.propertyMedia)
      .values({
        propertyId: property.id,
        kind: intent.k,
        storageKey: intent.key,
        mimeType: intent.m,
        sizeBytes: intent.s,
        sortOrder: agg?.last === null || agg?.last === undefined ? 0 : agg.last + 1,
      })
      .returning()
    if (!row) throw new Error('media insert returned nothing')
    await audit({ actorId: user.id, action: 'property.media_add', entityType: 'property', entityId: property.id, metadata: { mediaId: row.id, kind: row.kind, size: row.sizeBytes } }, tx)
    return row
  }).catch(async (err: unknown) => {
    // Not attached to a listing → the stored object would be an orphan.
    if (err instanceof UserError) await deleteObject(intent.key).catch(() => undefined)
    throw err
  })

  return {
    id: media.id,
    kind: media.kind,
    url: publicMediaUrl(media.storageKey),
    mimeType: media.mimeType,
    sizeBytes: media.sizeBytes,
    sortOrder: media.sortOrder,
    annotations: media.annotations,
  }
}
