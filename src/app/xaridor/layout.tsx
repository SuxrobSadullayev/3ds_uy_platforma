import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { CabinetNav } from '@/components/layout/cabinet-nav'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export const metadata: Metadata = { title: 'Xaridor kabineti', robots: { index: false } }

export default async function BuyerLayout({ children }: { children: ReactNode }) {
  await requirePageUser('buyer')
  const n = (await getT()).buyer.nav
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:py-8">
      <CabinetNav
        items={[
          { href: '/xaridor', label: n.home },
          { href: '/xaridor/tavsiyalar', label: n.recommendations },
          { href: '/sevimlilar', label: n.favorites },
          { href: '/xaridor/qidiruvlar', label: n.searches },
          { href: '/xaridor/uchrashuvlar', label: n.appointments },
          { href: '/bitimlar', label: n.deals },
          { href: '/ipoteka/arizalar', label: n.mortgage },
          { href: '/xabarlar', label: n.messages },
        ]}
      />
      {children}
    </div>
  )
}
