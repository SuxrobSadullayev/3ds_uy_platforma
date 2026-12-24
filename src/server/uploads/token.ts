import 'server-only'
import { z } from 'zod'
import { sign, unsign } from '@/lib/crypto'
import { MEDIA_KINDS } from '@/lib/company/media'

/** Upload intent, HMAC-signed so the client cannot alter key, size or type between steps. */
const payloadSchema = z.object({
  u: z.string().uuid(), // uploader user id
  p: z.string().uuid(), // property id
  k: z.enum(MEDIA_KINDS),
  key: z.string().regex(/^media\/\d{4}\/\d{2}\/[\w-]+\.[a-z0-9]+$/),
  m: z.string(),
  s: z.number().int().positive(),
  e: z.number().int(), // expiry, unix seconds
})

export type UploadIntent = z.infer<typeof payloadSchema>

/** How long the PUT may start after the intent was issued. */
export const UPLOAD_URL_TTL_SECONDS = 15 * 60
/** Large uploads on slow links may finish long after they started; completion stays open this long. */
const COMPLETE_GRACE_SECONDS = 6 * 60 * 60

export function issueUploadToken(intent: Omit<UploadIntent, 'e'>): { token: string; expiresAt: number } {
  const e = Math.floor(Date.now() / 1000) + UPLOAD_URL_TTL_SECONDS
  const token = sign(Buffer.from(JSON.stringify({ ...intent, e })).toString('base64url'))
  return { token, expiresAt: e }
}

export function readUploadToken(token: string, purpose: 'put' | 'complete'): UploadIntent | null {
  if (token.length > 2000) return null
  const value = unsign(token)
  if (!value) return null
  try {
    const parsed = payloadSchema.safeParse(JSON.parse(Buffer.from(value, 'base64url').toString('utf8')))
    if (!parsed.success) return null
    const limit = parsed.data.e + (purpose === 'complete' ? COMPLETE_GRACE_SECONDS : 0)
    return limit >= Date.now() / 1000 ? parsed.data : null
  } catch {
    return null
  }
}
