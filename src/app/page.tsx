import {
  ArrowRight,
  Banknote,
  Box,
  Briefcase,
  Building2,
  Construction,
  Gavel,
  Handshake,
  House,
  KeyRound,
  Landmark,
  Search,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { PropertyCard } from '@/components/catalog/property-card'
import { AuctionTeaserCard } from '@/components/home/auction-teaser-card'
import { HeroSearch } from '@/components/home/hero-search'
import { ButtonLink } from '@/components/ui/button'
import { Card, EmptyState } from '@/components/ui/card'
import { catalogHref } from '@/lib/catalog/filters'
import type { PropertyType } from '@/lib/db/schema'
import { fmt, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { REGIONS } from '@/lib/validation/common'
import { getHomeData } from '@/server/home/queries'

export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return {
    title: { absolute: t.home.meta.title },
    description: t.home.meta.description,
    alternates: { canonical: '/' },
    openGraph: { title: t.home.meta.title, description: t.home.meta.description, url: '/' },
  }
}

const TYPE_ICONS: Record<PropertyType, LucideIcon> = {
  apartment: Building2,
  house: House,
  office: Briefcase,
  shop: Store,
  warehouse: Warehouse,
  under_construction: Construction,
  state: Landmark,
}

const ROLE_ICONS = { buyer: Search, company: Building2, investor: TrendingUp, bank: Banknote } as const

function Section({ id, title, subtitle, action, children, className }: { id: string; title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={className ?? 'mx-auto max-w-7xl px-4 py-12 sm:py-16'}>
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id={id} className="text-2xl font-bold tracking-tight sm:text-3xl">
            {title}
          </h2>
          {subtitle ? <p className="mt-1 text-muted">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline dark:text-brand-200">
      {children}
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  )
}

export default async function HomePage() {
  const [t, locale, data] = await Promise.all([getT(), getLocale(), getHomeData()])
  const h = t.home

  const stats = [
    { label: h.stats.activeListings, value: data.stats.activeListings, icon: Building2 },
    { label: h.stats.users, value: data.stats.users, icon: Users },
    { label: h.stats.deals, value: data.stats.deals, icon: Handshake },
    { label: h.stats.auctions, value: data.stats.auctions, icon: Gavel },
  ]
  const features = [
    { key: 'tour3d', icon: Box, image: '/images/property-2.png', href: catalogHref({ has3d: true }) },
    { key: 'ai', icon: Sparkles, image: '/images/property-4.png', href: '/narx-baholash' },
    { key: 'r2o', icon: KeyRound, image: '/images/property-5.png', href: '/rent-to-own' },
  ] as const

  return (
    <>
      {/* Hero */}
      <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
        <Image src="/images/hero-city.png" alt={h.hero.imageAlt} fill priority sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/80 via-slate-950/60 to-slate-950/85" aria-hidden />
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-16 sm:pb-16 sm:pt-24">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white ring-1 ring-white/20">
            <Box className="size-4" aria-hidden />
            {h.hero.eyebrow}
          </p>
          <h1 id="hero-title" className="mt-4 max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl">
            {h.hero.title}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-200">{h.hero.subtitle}</p>
          <div className="mt-8 max-w-5xl">
            <HeroSearch regions={REGIONS} />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section aria-labelledby="stats-title" className="border-b border-border bg-surface">
        <h2 id="stats-title" className="sr-only">
          {h.stats.title}
        </h2>
        <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-px px-4 py-6 lg:grid-cols-4">
          {stats.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3 px-2 py-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900 dark:text-brand-200">
                <Icon className="size-5" aria-hidden />
              </span>
              <div className="flex flex-col-reverse">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="text-2xl font-bold tabular-nums">{formatNumber(value, 0)}</dd>
              </div>
            </div>
          ))}
        </dl>
      </section>

      {/* Categories */}
      <Section id="categories-title" title={h.categories.title} subtitle={h.categories.subtitle}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          {data.categories.map(({ type, count }) => {
            const Icon = TYPE_ICONS[type]
            return (
              <li key={type}>
                <Link
                  href={catalogHref({ type })}
                  className="flex h-full flex-col items-start gap-3 rounded-card border border-border bg-surface p-4 shadow-sm transition hover:border-brand-500 hover:shadow-md"
                >
                  <span className="flex size-10 items-center justify-center rounded-lg bg-accent-50 text-accent-700 dark:bg-accent-700/20 dark:text-accent-100">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="font-medium leading-tight">{t.common.propertyTypes[type]}</span>
                  <span className="text-sm text-muted tabular-nums">{fmt(h.categories.count, { n: formatNumber(count, 0) })}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </Section>

      {/* Featured */}
      <Section
        id="featured-title"
        title={h.featured.title}
        subtitle={h.featured.subtitle}
        action={<MoreLink href="/mulklar">{h.featured.viewAll}</MoreLink>}
        className="mx-auto max-w-7xl px-4 pb-12 sm:pb-16"
      >
        {data.featured.length ? (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.featured.map((item, i) => (
              <li key={item.id} className="flex">
                <PropertyCard item={item} priority={i < 3} className="w-full" />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={h.featured.empty} text={h.featured.emptyText} />
        )}
      </Section>

      {/* Auctions */}
      <div className="border-y border-border bg-surface">
        <Section id="auctions-title" title={h.auctions.title} subtitle={h.auctions.subtitle} action={<MoreLink href="/auktsion">{h.auctions.viewAll}</MoreLink>}>
          {data.auctions.length ? (
            <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {data.auctions.map((a) => (
                <li key={a.id} className="flex [&>*]:w-full">
                  <AuctionTeaserCard auction={a} t={t} locale={locale} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={h.auctions.empty} text={h.auctions.emptyText} />
          )}
        </Section>
      </div>

      {/* How it works */}
      <Section id="how-title" title={h.how.title} subtitle={h.how.subtitle}>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(ROLE_ICONS) as (keyof typeof ROLE_ICONS)[]).map((role) => {
            const Icon = ROLE_ICONS[role]
            const r = h.how.roles[role]
            return (
              <li key={role}>
                <Card className="h-full p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-lg bg-brand-600 text-white">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <h3 className="font-semibold">{r.title}</h3>
                  </div>
                  <ol className="mt-4 space-y-3">
                    {r.steps.map((step, i) => (
                      <li key={step} className="flex gap-3 text-sm">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold tabular-nums" aria-hidden>
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </Card>
              </li>
            )
          })}
        </ul>
      </Section>

      {/* 3D / AI / R2O */}
      <Section id="features-title" title={h.features.title} className="mx-auto max-w-7xl px-4 pb-12 sm:pb-16">
        <ul className="grid gap-5 lg:grid-cols-3">
          {features.map(({ key, icon: Icon, image, href }) => {
            const f = h.features[key]
            return (
              <li key={key}>
                <Card className="flex h-full flex-col overflow-hidden">
                  <div className="relative aspect-[16/9]">
                    <Image src={image} alt="" fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover" />
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <h3 className="flex items-center gap-2 text-lg font-semibold">
                      <Icon className="size-5 text-accent-600" aria-hidden />
                      {f.title}
                    </h3>
                    <p className="text-sm text-muted">{f.text}</p>
                    <div className="mt-auto pt-2">
                      <MoreLink href={href}>{f.cta}</MoreLink>
                    </div>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      </Section>

      {/* CTA */}
      <section aria-labelledby="cta-title" className="mx-auto max-w-7xl px-4">
        <div className="rounded-card bg-gradient-to-br from-brand-700 to-accent-700 px-6 py-10 text-center text-white sm:px-12 sm:py-14">
          <h2 id="cta-title" className="text-2xl font-bold sm:text-3xl">
            {h.cta.title}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-white/90">{h.cta.text}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/royxatdan-otish" size="lg" className="bg-white text-brand-700 hover:bg-brand-50">
              {h.cta.register}
            </ButtonLink>
            <ButtonLink href="/mulklar" size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10">
              {h.cta.browse}
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  )
}
