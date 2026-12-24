import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth/session'
import { uuid } from '@/lib/validation/common'
import { canView, getAuction, getAuctionSnapshot } from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

/** Public live state of an auction (fallback polling when SSE is unavailable). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!uuid.safeParse(id).success) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const a = await getAuction(id)
  if (!a || !canView(a, await getCurrentUser())) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json(await getAuctionSnapshot(a), { headers: { 'Cache-Control': 'no-store' } })
}
