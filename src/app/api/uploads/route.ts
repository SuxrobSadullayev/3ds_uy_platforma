import { NextResponse, type NextRequest } from 'next/server'
import { errorResponse, isSameOrigin, jsonError } from '@/server/uploads/http'
import { beginSchema, beginUpload } from '@/server/uploads/service'

/** Starts a listing media upload: returns where to PUT the file (presigned S3 URL or local signed URL). */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, "Ruxsat yo'q")
  const body: unknown = await req.json().catch(() => null)
  const parsed = beginSchema.safeParse(body)
  if (!parsed.success) return jsonError(400, "Ma'lumotlar noto'g'ri kiritilgan")
  try {
    return NextResponse.json({ ok: true, data: await beginUpload(parsed.data) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return errorResponse(err)
  }
}
