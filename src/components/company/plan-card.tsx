import { Check } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/cn'

export function PlanCard({ name, price, features, current, currentLabel }: { name: string; price: string; features: string[]; current: boolean; currentLabel: string }) {
  return (
    <Card className={cn('flex flex-col gap-3 p-5', current && 'border-brand-600 ring-1 ring-brand-600')}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{name}</h3>
        {current ? <Badge tone="brand">{currentLabel}</Badge> : null}
      </div>
      <p className="text-xl font-bold tabular-nums">{price}</p>
      <ul className="flex flex-col gap-1.5 text-sm">
        {features.map((f) => (
          <li key={f} className="flex gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-accent-600" aria-hidden />
            {f}
          </li>
        ))}
      </ul>
    </Card>
  )
}
