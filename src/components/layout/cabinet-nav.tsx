'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/cn'

export type CabinetNavItem = { href: string; label: string }

/** Horizontal tab navigation for a role cabinet. The first item is the cabinet root (exact match). */
export function CabinetNav({ items }: { items: CabinetNavItem[] }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Kabinet" className="-mx-4 mb-6 overflow-x-auto border-b border-border px-4">
      <ul className="flex gap-1">
        {items.map((item, i) => {
          const active = i === 0 ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  '-mb-px block border-b-2 border-transparent px-3 py-2.5 text-sm font-medium whitespace-nowrap text-muted hover:text-fg',
                  active && 'border-brand-600 text-fg',
                )}
              >
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
