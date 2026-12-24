import { BadgeCheck, Home, KeyRound, Lock, Repeat } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { R2oCalculator } from '@/components/r2o/r2o-calculator'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, EmptyState, PageHeader } from '@/components/ui/card'
import { getCurrentUser } from '@/lib/auth/session'
import { fmt, formatDate, formatMoney, formatMoneyShort } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { R2O_DEFAULT_MIN_MONTHS } from '@/lib/r2o/schedule'
import { r2oListings } from '@/server/r2o/queries'

export const metadata = {
  title: 'Rent-to-Own',
  description: "Ijaradan egalikka: oylik to'lovning bir qismi xarid narxiga hisoblanadi, narx qulflanadi.",
}

const STEP_ICONS = [Home, Repeat, KeyRound]

export default async function RentToOwnPage() {
  const [t, locale, user, listings] = await Promise.all([getT(), getLocale(), getCurrentUser(), r2oListings()])
  const l = t.r2o.landing
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <PageHeader
        title={l.title}
        description={l.subtitle}
        actions={
          user ? (
            <>
              <ButtonLink href="/rent-to-own/mening" variant="outline">
                {l.myAgreements}
              </ButtonLink>
              <ButtonLink href="/rent-to-own/shartnomalar" variant="ghost">
                {l.sellerAgreements}
              </ButtonLink>
            </>
          ) : null
        }
      />
      <section aria-labelledby="how" className="mb-10">
        <h2 id="how" className="mb-4 text-xl font-semibold">
          {l.howTitle}
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {l.steps.map((s, i) => {
            const Icon = STEP_ICONS[i] ?? Home
            return (
              <li key={s.title}>
                <Card className="h-full">
                  <CardBody>
                    <span className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900 dark:text-brand-200">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <h3 className="mt-3 font-semibold">
                      {i + 1}. {s.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted">{s.text}</p>
                  </CardBody>
                </Card>
              </li>
            )
          })}
        </ol>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card>
            <CardBody className="flex gap-3">
              <Lock className="mt-0.5 size-5 shrink-0 text-accent-600" aria-hidden />
              <div>
                <h3 className="font-semibold">{l.lockTitle}</h3>
                <p className="mt-1 text-sm text-muted">{l.lockText}</p>
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="flex gap-3">
              <BadgeCheck className="mt-0.5 size-5 shrink-0 text-accent-600" aria-hidden />
              <div>
                <h3 className="font-semibold">{l.buybackTitle}</h3>
                <p className="mt-1 text-sm text-muted">{l.buybackText}</p>
              </div>
            </CardBody>
          </Card>
        </div>
      </section>
      <section className="mb-10">
        <R2oCalculator />
      </section>
      <section aria-labelledby="r2o-list">
        <h2 id="r2o-list" className="mb-4 text-xl font-semibold">
          {l.listTitle}
        </h2>
        {listings.length === 0 ? (
          <EmptyState title={l.listEmpty} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((p) => (
              <li key={p.id}>
                <Card className="h-full overflow-hidden">
                  <Link href={`/mulklar/${p.id}`} className="block">
                    <div className="relative aspect-[4/3] bg-surface-2">
                      {p.coverUrl ? <Image src={p.coverUrl} alt={p.title} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" /> : null}
                    </div>
                    <CardBody>
                      <h3 className="line-clamp-1 font-semibold">{p.title}</h3>
                      <p className="text-sm text-muted">
                        {p.region}, {p.district} · {p.rooms} {t.common.units.rooms} · {p.areaM2} {t.common.units.m2}
                      </p>
                      <p className="mt-2 text-lg font-bold">{fmt(l.perMonth, { amount: formatMoney(p.monthly ?? 0, locale) })}</p>
                      <p className="text-sm text-muted">
                        {formatMoneyShort(p.price, locale)} · {fmt(l.minMonths, { n: p.minMonths ?? R2O_DEFAULT_MIN_MONTHS })}
                      </p>
                      {p.priceLockUntil ? <p className="mt-1 text-xs text-accent-700 dark:text-accent-500">{fmt(l.lockUntil, { date: formatDate(p.priceLockUntil, locale) })}</p> : null}
                    </CardBody>
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
