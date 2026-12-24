import Link from 'next/link'
import { cn } from '@/lib/cn'

/** Simple link tabs (URL-driven) for sub-views inside an admin page. */
export function LinkTabs({ items, label }: { items: { href: string; label: string; active: boolean }[]; label: string }) {
  return (
    <nav aria-label={label} className="mb-4 flex gap-2">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.active ? 'page' : undefined}
          className={cn('rounded-full border border-border px-4 py-1.5 text-sm', i.active ? 'bg-brand-600 text-white border-brand-600' : 'hover:bg-surface-2')}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  )
}
