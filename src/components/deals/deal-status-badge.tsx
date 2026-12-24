import { Badge } from '@/components/ui/badge'
import type { DealStatus } from '@/server/deals/state'

const TONE: Record<DealStatus, 'brand' | 'warning' | 'success' | 'danger'> = {
  initiated: 'brand',
  escrow_funded: 'warning',
  signed: 'brand',
  completed: 'success',
  cancelled: 'danger',
}

export function DealStatusBadge({ status, label }: { status: DealStatus; label: string }) {
  return <Badge tone={TONE[status]}>{label}</Badge>
}
