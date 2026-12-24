import Link from 'next/link'
import { CONTACT } from '@/components/static/contact-info'
import { formatPhone } from '@/lib/format'
import { getT } from '@/lib/i18n/server'

export async function SiteFooter() {
  const t = await getT()
  const year = new Date().getFullYear()
  return (
    <footer className="mt-16 border-t border-border bg-surface">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-bold">{t.common.brand}</p>
          <p className="mt-2 text-sm text-muted">{t.common.tagline}</p>
        </div>
        <nav aria-label="Platforma" className="text-sm">
          <ul className="space-y-2">
            <li><Link className="text-muted hover:text-fg" href="/mulklar">{t.common.nav.catalog}</Link></li>
            <li><Link className="text-muted hover:text-fg" href="/auktsion">{t.common.nav.auctions}</Link></li>
            <li><Link className="text-muted hover:text-fg" href="/rent-to-own">{t.common.nav.rentToOwn}</Link></li>
            <li><Link className="text-muted hover:text-fg" href="/narx-baholash">{t.common.nav.valuation}</Link></li>
          </ul>
        </nav>
        <nav aria-label="Kompaniya" className="text-sm">
          <ul className="space-y-2">
            <li><Link className="text-muted hover:text-fg" href="/haqimizda">{t.common.nav.about}</Link></li>
            <li><Link className="text-muted hover:text-fg" href="/boglanish">{t.common.nav.contact}</Link></li>
            <li><Link className="text-muted hover:text-fg" href="/shartlar">{t.common.footer.terms}</Link></li>
            <li><Link className="text-muted hover:text-fg" href="/maxfiylik">{t.common.footer.privacy}</Link></li>
          </ul>
        </nav>
        <div className="text-sm">
          <p className="font-medium">{t.common.footer.callCenter}</p>
          <a className="mt-1 block text-muted hover:text-fg" href={`tel:${CONTACT.phone}`}>{formatPhone(CONTACT.phone)}</a>
          <a className="block text-muted hover:text-fg" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
          <p className="mt-1 text-muted">{t.common.footer.workingHours}</p>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted">
        © {year} {t.common.brand}. {t.common.footer.rights}
      </div>
    </footer>
  )
}
