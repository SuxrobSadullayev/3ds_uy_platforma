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

/** Only allow same-site relative redirects (prevents open redirect). */
export function safeNext(next: string | undefined | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  return next
}
