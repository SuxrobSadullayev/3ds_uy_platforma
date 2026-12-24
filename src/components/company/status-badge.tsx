import { Badge } from '@/components/ui/badge'

type Status = 'draft' | 'pending' | 'active' | 'rejected' | 'sold' | 'archived'

const TONE: Record<Status, 'neutral' | 'brand' | 'success' | 'warning' | 'danger'> = {
  draft: 'neutral',
  pending: 'warning',
  active: 'success',
  rejected: 'danger',
  sold: 'brand',
  archived: 'neutral',
}

export function ListingStatusBadge({ status, label }: { status: Status; label: string }) {
  return <Badge tone={TONE[status]}>{label}</Badge>
}

const APPOINTMENT_TONE = { requested: 'warning', confirmed: 'success', cancelled: 'neutral', completed: 'brand' } as const

export function AppointmentStatusBadge({ status, label }: { status: keyof typeof APPOINTMENT_TONE; label: string }) {
  return <Badge tone={APPOINTMENT_TONE[status]}>{label}</Badge>
}
