import { Bell, Box, LogOut, User } from 'lucide-react'
import Link from 'next/link'
import { count } from 'drizzle-orm'
import { and, eq, isNull } from 'drizzle-orm'
import { ButtonLink } from '@/components/ui/button'
import { ROLE_HOME } from '@/lib/auth/rbac'
import { getCurrentUser } from '@/lib/auth/session'
import { getDb, schema } from '@/lib/db'
import { getT } from '@/lib/i18n/server'
import { logout } from '@/server/auth/actions'
import { LocaleSwitch } from './locale-switch'
import { MobileNav } from './mobile-nav'
import { NavLinks } from './nav-links'
import { ThemeToggle } from './theme-toggle'

export async function SiteHeader() {
  const [t, user] = await Promise.all([getT(), getCurrentUser()])
  const unread = user
    ? ((
        await getDb()
          .select({ n: count() })
          .from(schema.notifications)
          .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)))
      )[0]?.n ?? 0)
    : 0
  const links = [
    { href: '/mulklar', label: t.common.nav.catalog },
    { href: '/auktsion', label: t.common.nav.auctions },
    { href: '/rent-to-own', label: t.common.nav.rentToOwn },
    { href: '/narx-baholash', label: t.common.nav.valuation },
    { href: '/ipoteka', label: t.common.nav.mortgage },
  ]
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/90 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded focus:bg-brand-600 focus:px-3 focus:py-1 focus:text-white">
        Asosiy kontentga o&apos;tish
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-accent-600 text-white">
            <Box className="size-5" aria-hidden />
          </span>
          {t.common.brand}
        </Link>
        <NavLinks links={links} />
        <div className="ml-auto flex items-center gap-1.5">
          <div className="hidden sm:block">
            <LocaleSwitch />
          </div>
          <ThemeToggle />
          {user ? (
            <>
              <Link href="/bildirishnomalar" className="relative rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" aria-label={`${t.common.nav.notifications}${unread ? ` (${unread})` : ''}`}>
                <Bell className="size-5" aria-hidden />
                {unread > 0 ? (
                  <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>
                ) : null}
              </Link>
              <ButtonLink href={ROLE_HOME[user.role]} size="sm" className="hidden sm:inline-flex">
                <User aria-hidden />
                {t.common.nav.cabinet}
              </ButtonLink>
              <form action={logout} className="hidden sm:block">
                <button type="submit" className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" aria-label={t.common.nav.logout} title={t.common.nav.logout}>
                  <LogOut className="size-5" aria-hidden />
                </button>
              </form>
            </>
          ) : (
            <>
              <ButtonLink href="/kirish" variant="ghost" size="sm" className="hidden sm:inline-flex">
                {t.common.nav.login}
              </ButtonLink>
              <ButtonLink href="/royxatdan-otish" size="sm" className="hidden sm:inline-flex">
                {t.common.nav.register}
              </ButtonLink>
            </>
          )}
          <MobileNav
            links={links}
            user={user ? { home: ROLE_HOME[user.role], name: user.fullName } : null}
            logoutAction={logout}
          />
        </div>
      </div>
    </header>
  )
}
