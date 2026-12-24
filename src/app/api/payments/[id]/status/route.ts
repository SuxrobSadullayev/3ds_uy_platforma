import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/auth/session'
import { getDb, schema } from '@/lib/db'

export const dynamic = 'force-dynamic'

/** Status of the caller's own payment, polled by the payment result page. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })
  const { id } = await params
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const [p] = await getDb()
    .select({ status: schema.payments.status, paidAt: schema.payments.paidAt })
    .from(schema.payments)
    .where(and(eq(schema.payments.id, id), eq(schema.payments.userId, user.id)))
    .limit(1)
  if (!p) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json(p, { headers: { 'Cache-Control': 'no-store' } })
}
