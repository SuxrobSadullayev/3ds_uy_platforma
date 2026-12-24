import { NextResponse } from 'next/server'
import { handlePaymeRequest } from '@/server/payments/payme'

export const dynamic = 'force-dynamic'

/** Payme Merchant API endpoint (JSON-RPC 2.0). Payme expects HTTP 200 for every answer, errors included. */
export async function POST(req: Request) {
  const raw = await req.text()
  if (raw.length > 64 * 1024) return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: { uz: "So'rov juda katta", ru: 'Слишком большой запрос', en: 'Request too large' } } })
  return NextResponse.json(await handlePaymeRequest(req.headers.get('authorization'), raw))
}
