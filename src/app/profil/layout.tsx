import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { CabinetNav } from '@/components/layout/cabinet-nav'
import { PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { getT } from '@/lib/i18n/server'

export const metadata: Metadata = { title: 'Profil sozlamalari', robots: { index: false } }

export default async function ProfileLayout({ children }: { children: ReactNode }) {
  await requirePageUser()
  const t = (await getT()).profile
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-8">
      <PageHeader title={t.title} description={t.subtitle} />
      <CabinetNav
        items={[
          { href: '/profil', label: t.nav.personal },
          { href: '/profil/xavfsizlik', label: t.nav.security },
          { href: '/profil/sozlamalar', label: t.nav.notifications },
          { href: '/profil/kyc', label: t.nav.kyc },
          { href: '/profil/referal', label: t.nav.referral },
          { href: '/profil/tolovlar', label: t.nav.payments },
        ]}
      />
      {children}
    </div>
  )
}
