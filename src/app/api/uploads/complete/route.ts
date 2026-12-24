import { NextResponse, type NextRequest } from 'next/server'
import { errorResponse, isSameOrigin, jsonError } from '@/server/uploads/http'
import { completeSchema, completeUpload } from '@/server/uploads/service'

/** Verifies the uploaded object (exists, exact size, file signature) and attaches it to the listing. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, "Ruxsat yo'q")
  const body: unknown = await req.json().catch(() => null)
  const parsed = completeSchema.safeParse(body)
  if (!parsed.success) return jsonError(400, "Ma'lumotlar noto'g'ri kiritilgan")
  try {
    return NextResponse.json({ ok: true, data: await completeUpload(parsed.data) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return errorResponse(err)
  }
}
