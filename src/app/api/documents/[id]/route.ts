import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/auth/session'
import { documentAsText, getDocumentForUser } from '@/server/documents/service'

export const dynamic = 'force-dynamic'

/** Plain-text download of a document with its signatures; parties and super admins only. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })
  const { id } = await params
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const found = await getDocumentForUser(id, user)
  if (!found) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const filename = `hujjat-${found.doc.id.slice(0, 8)}.txt`
  return new NextResponse(documentAsText(found.doc, found.signatures), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
