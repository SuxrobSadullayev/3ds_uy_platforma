import type { Role } from '@/lib/db/schema'

/** Roles a visitor may pick at sign-up. Admins and state operators are created by a super admin. */
export const SELF_SERVICE_ROLES = ['buyer', 'investor', 'realtor', 'company', 'bank'] as const satisfies readonly Role[]

export const ROLE_HOME: Record<Role, string> = {
  super_admin: '/admin',
  company: '/kompaniya',
  buyer: '/xaridor',
  investor: '/investor',
  realtor: '/rieltor',
  bank: '/bank',
  state_operator: '/davlat-operator',
}

/** Only allow same-origin relative redirects (prevents open redirect, incl. `/\t/evil.com` tricks). */
export function safeNext(next: string | undefined | null): string | null {
  if (typeof next !== 'string' || !next.startsWith('/') || /[\u0000-\u001f\u007f\\]/.test(next)) return null
  try {
    const base = 'http://internal.invalid'
    const url = new URL(next, base)
    if (url.origin !== base) return null
    const path = url.pathname + url.search + url.hash
    return path.startsWith('//') ? null : path
  } catch {
    return null
  }
}
