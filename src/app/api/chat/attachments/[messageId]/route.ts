import { NextResponse, type NextRequest } from 'next/server'
import { AuthError, requireUser } from '@/lib/auth/rbac'
import { objectUrl } from '@/lib/services/storage'
import { getAttachmentForUser } from '@/server/chat/queries'

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Authorizes a participant at access time, then redirects to a short-lived signed URL of the private object. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ messageId: string }> }) {
  let userId: string
  try {
    userId = (await requireUser()).id
  } catch (err) {
    if (err instanceof AuthError) return new NextResponse(null, { status: err.code === 'UNAUTHENTICATED' ? 401 : 403 })
    throw err
  }
  const { messageId } = await params
  if (!UUID_RE.test(messageId)) return new NextResponse(null, { status: 404 })
  const file = await getAttachmentForUser(userId, messageId)
  if (!file) return new NextResponse(null, { status: 404 })
  const url = await objectUrl(file.key, { private: true })
  const res = NextResponse.redirect(new URL(url, req.nextUrl.origin), 302)
  res.headers.set('Cache-Control', 'private, no-store')
  res.headers.set('Referrer-Policy', 'no-referrer')
  return res
}
