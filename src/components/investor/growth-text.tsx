import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { formatNumber } from '@/lib/format'

/** Signed percentage with an arrow icon, so direction is not conveyed by color alone. */
export function GrowthText({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted">—</span>
  const up = value >= 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className={`inline-flex items-center gap-0.5 tabular-nums ${up ? 'text-success' : 'text-danger'}`}>
      <Icon className="size-4" aria-hidden />
      {up ? '+' : ''}
      {formatNumber(value, 1)}%
    </span>
  )
}
