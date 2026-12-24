import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'
import { UserError } from '@/lib/action'
import { AuthError } from '@/lib/auth/rbac'

/**
 * CSRF guard for cookie-authenticated route handlers: the browser's Origin must be this host.
 * (Server actions get the same check from Next; route handlers do not.)
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return false
  const host = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || req.headers.get('host')
  try {
    return Boolean(host) && new URL(origin).host === host
  } catch {
    return false
  }
}

export function jsonError(status: number, error: string): NextResponse {
  return NextResponse.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** Maps thrown errors to JSON responses; unexpected ones are logged and hidden. */
export function errorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError) return jsonError(err.code === 'UNAUTHENTICATED' ? 401 : 403, err.code === 'UNAUTHENTICATED' ? 'Avval tizimga kiring' : "Bu amal uchun ruxsat yo'q")
  if (err instanceof UserError) return jsonError(400, err.message)
  console.error('[uploads] unexpected error', err)
  return jsonError(500, "Kutilmagan xatolik. Birozdan so'ng qayta urinib ko'ring")
}
