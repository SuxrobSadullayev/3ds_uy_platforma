'use client'

import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { useI18n } from '@/lib/i18n/client'
import { LocaleSwitch } from './locale-switch'

export function MobileNav({
  links,
  user,
  logoutAction,
}: {
  links: { href: string; label: string }[]
  user: { home: string; name: string } | null
  logoutAction: () => Promise<void>
}) {
  const { t } = useI18n()
  const pathname = usePathname()
  // Remember where the menu was opened; navigating elsewhere closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpenOn(open ? null : pathname)} aria-expanded={open} aria-controls="mobile-nav" className="rounded-lg p-2 hover:bg-surface-2" aria-label={t.common.nav.menu}>
        {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
      </button>
      {open ? (
        <nav id="mobile-nav" aria-label={t.common.nav.menu} className="absolute inset-x-0 top-16 border-b border-border bg-surface p-4 shadow-lg">
          <ul className="flex flex-col gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block rounded-lg px-3 py-3 text-base font-medium hover:bg-surface-2">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
            <LocaleSwitch />
            {user ? (
              <>
                <Link href={user.home} className="rounded-lg bg-brand-600 px-3 py-3 text-center font-medium text-white">
                  {t.common.nav.cabinet} · {user.name}
                </Link>
                <form action={logoutAction}>
                  <button type="submit" className="w-full rounded-lg border border-border px-3 py-3 font-medium">
                    {t.common.nav.logout}
                  </button>
                </form>
              </>
            ) : (
              <>
                <Link href="/kirish" className="rounded-lg border border-border px-3 py-3 text-center font-medium">
                  {t.common.nav.login}
                </Link>
                <Link href="/royxatdan-otish" className="rounded-lg bg-brand-600 px-3 py-3 text-center font-medium text-white">
                  {t.common.nav.register}
                </Link>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </div>
  )
}
