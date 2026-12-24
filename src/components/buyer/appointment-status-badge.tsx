import { Badge } from '@/components/ui/badge'

const TONE = { requested: 'warning', confirmed: 'success', cancelled: 'danger', completed: 'neutral' } as const

export function AppointmentStatusBadge({ status, label }: { status: keyof typeof TONE; label: string }) {
  return <Badge tone={TONE[status]}>{label}</Badge>
}
