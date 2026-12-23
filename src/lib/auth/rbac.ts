import 'server-only'
import { redirect } from 'next/navigation'
import type { Role } from '@/lib/db/schema'
import { getCurrentUser, type SessionUser } from './session'

export { ROLE_HOME, SELF_SERVICE_ROLES } from './roles'

export class AuthError extends Error {
  constructor(public readonly code: 'UNAUTHENTICATED' | 'FORBIDDEN') {
    super(code)
  }
}

/** For pages: redirects to login when signed out, to home when the role is not allowed. */
export async function requirePageUser(...roles: Role[]): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) redirect('/kirish')
  if (roles.length > 0 && !roles.includes(user.role) && user.role !== 'super_admin') redirect('/403')
  return user
}

/** For server actions and route handlers: throws AuthError, which actions turn into an error result. */
export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) throw new AuthError('UNAUTHENTICATED')
  if (roles.length > 0 && !roles.includes(user.role) && user.role !== 'super_admin') throw new AuthError('FORBIDDEN')
  return user
}
