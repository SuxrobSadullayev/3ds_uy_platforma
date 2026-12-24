import { NextResponse } from 'next/server'
import { handleClickRequest } from '@/server/payments/click'

export const dynamic = 'force-dynamic'

/** Click SHOP API Complete callback (application/x-www-form-urlencoded). */
export async function POST(req: Request) {
  const raw = await req.text()
  if (raw.length > 16 * 1024) return NextResponse.json({ error: -8, error_note: 'Error in request from click' })
  return NextResponse.json(await handleClickRequest('complete', new URLSearchParams(raw)))
}
