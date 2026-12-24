import { EmptyState } from '@/components/ui/card'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { BankOrg } from '@/server/bank/queries'

/** Explains why the bank cabinet is unavailable (no org, pending or blocked); null when the org is active. */
export function BankOrgNotice({ org, t }: { org: BankOrg | null; t: Dictionary }) {
  const o = t.bank.org
  if (!org) return <EmptyState title={o.missingTitle} text={o.missingText} />
  if (org.status === 'pending') return <EmptyState title={o.pendingTitle} text={o.pendingText} />
  if (org.status === 'blocked') return <EmptyState title={o.blockedTitle} text={o.blockedText} />
  return null
}
