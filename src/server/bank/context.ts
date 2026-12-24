import 'server-only'
import { requirePageUser } from '@/lib/auth/rbac'
import { getBankOrg } from '@/server/bank/queries'

/** Signed-in bank user with an active bank organization, or null (the layout shows why). */
export async function activeBankContext() {
  const user = await requirePageUser('bank')
  const org = await getBankOrg(user)
  return org?.status === 'active' ? { user, org } : null
}
