import { NextResponse, type NextRequest } from 'next/server'
import { getCurrentUser } from '@/lib/auth/session'
import { env } from '@/lib/env'
import { UploadStreamError, writeLocalStream } from '@/server/uploads/objects'
import { isSameOrigin, jsonError } from '@/server/uploads/http'
import { readUploadToken } from '@/server/uploads/token'

const STREAM_ERRORS: Record<UploadStreamError['code'], [number, string]> = {
  too_large: [413, "Fayl e'lon qilingan hajmdan katta"],
  size_mismatch: [400, "Fayl to'liq yuklanmadi"],
  bad_signature: [415, 'Fayl mazmuni uning turiga mos emas'],
  exists: [409, 'Bu yuklash allaqachon bajarilgan'],
}

/** Local-storage counterpart of a presigned S3 PUT: streams the body to disk with size and type checks. */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  if (env().STORAGE_DRIVER !== 'local') return jsonError(404, 'Topilmadi')
  if (!isSameOrigin(req)) return jsonError(403, "Ruxsat yo'q")
  const intent = readUploadToken((await params).token, 'put')
  if (!intent) return jsonError(403, "Yuklash havolasi yaroqsiz yoki muddati o'tgan")
  const user = await getCurrentUser()
  if (!user || user.id !== intent.u) return jsonError(403, "Ruxsat yo'q")
  if (req.headers.get('content-type')?.split(';')[0]?.trim() !== intent.m) return jsonError(415, "Fayl turi mos emas")
  const declared = Number(req.headers.get('content-length') ?? NaN)
  if (Number.isFinite(declared) && declared !== intent.s) return jsonError(400, "Fayl hajmi mos emas")
  if (!req.body) return jsonError(400, "Fayl bo'sh")
  try {
    await writeLocalStream(intent.key, req.body, intent.m, intent.s)
    return new NextResponse(null, { status: 204 })
  } catch (err) {
    if (err instanceof UploadStreamError) {
      const [status, message] = STREAM_ERRORS[err.code]
      return jsonError(status, message)
    }
    console.error('[uploads] local write failed', err)
    return jsonError(500, "Faylni saqlab bo'lmadi")
  }
}
