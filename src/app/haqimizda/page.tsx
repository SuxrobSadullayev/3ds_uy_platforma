import { Banknote, Building2, Eye, FileText, Gavel, Languages, Search, ShieldCheck, TrendingUp, Users, type LucideIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import { ButtonLink } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { Role } from '@/lib/db/schema'
import { getT } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.legal.about.metaTitle, description: t.legal.about.metaDescription, alternates: { canonical: '/haqimizda' } }
}

const PROBLEM_ICONS: LucideIcon[] = [ShieldCheck, Eye, FileText, TrendingUp, Gavel, Languages]
const ROLE_ORDER: { role: Role; icon: LucideIcon }[] = [
  { role: 'company', icon: Building2 },
  { role: 'buyer', icon: Search },
  { role: 'investor', icon: TrendingUp },
  { role: 'realtor', icon: Users },
  { role: 'bank', icon: Banknote },
  { role: 'state_operator', icon: Gavel },
  { role: 'super_admin', icon: ShieldCheck },
]

export default async function AboutPage() {
  const t = await getT()
  const a = t.legal.about
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:py-14">
      <div className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{a.title}</h1>
          <p className="mt-4 text-lg text-muted">{a.lead}</p>
          <h2 className="mt-8 text-xl font-semibold">{a.missionTitle}</h2>
          <p className="mt-2 leading-relaxed">{a.mission}</p>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-card">
          <Image src="/images/hero-city.png" alt={t.home.hero.imageAlt} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
      </div>

      <section aria-labelledby="problems-title" className="mt-16">
        <h2 id="problems-title" className="text-2xl font-bold tracking-tight">
          {a.problemsTitle}
        </h2>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {a.problems.map((p, i) => {
            const Icon = PROBLEM_ICONS[i] ?? ShieldCheck
            return (
              <li key={p.title}>
                <Card className="h-full p-5">
                  <Icon className="size-6 text-accent-600" aria-hidden />
                  <h3 className="mt-3 font-semibold">{p.title}</h3>
                  <p className="mt-1 text-sm text-muted">{p.text}</p>
                </Card>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="roles-title" className="mt-16">
        <h2 id="roles-title" className="text-2xl font-bold tracking-tight">
          {a.rolesTitle}
        </h2>
        <p className="mt-1 text-muted">{a.rolesLead}</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ROLE_ORDER.map(({ role, icon: Icon }) => (
            <li key={role} className="flex gap-3 rounded-card border border-border bg-surface p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900 dark:text-brand-200">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="font-semibold">{t.common.roles[role]}</h3>
                <p className="mt-0.5 text-sm text-muted">{a.roles[role]}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="about-cta" className="mt-16 rounded-card border border-border bg-surface p-8 text-center">
        <h2 id="about-cta" className="text-2xl font-bold">
          {a.ctaTitle}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-muted">{a.ctaText}</p>
        <ButtonLink href="/boglanish" size="lg" className="mt-6">
          {a.ctaButton}
        </ButtonLink>
      </section>
    </div>
  )
}
