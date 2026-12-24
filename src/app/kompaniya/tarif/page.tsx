import { enabledProviders } from '@/server/payments/providers'
import { Check } from 'lucide-react'
import { PlanCard } from '@/components/company/plan-card'
import { PremiumForm, SubscriptionForm } from '@/components/company/plan-forms'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/card'
import { effectivePlan, hasActivePeriod, PLAN_IDS, PLANS } from '@/lib/company/plans'
import { fmt, formatDate, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { getSettings } from '@/lib/services/settings'
import { getCompanyPage } from '@/server/company/context'
import { countOccupiedSlots, listPremiumCandidates } from '@/server/company/queries'

export const metadata = { title: 'Tarif' }

export default async function CompanyPlanPage() {
  const { user, org, orgState } = await getCompanyPage()
  const [t, locale, settings, candidates] = await Promise.all([getT(), getLocale(), getSettings(), listPremiumCandidates(user.id)])
  const p = t.company.plan
  const providers = await enabledProviders()
  const canPay = orgState === 'active' && org !== null
  const used = org ? await countOccupiedSlots(org.id) : 0
  const active = org ? hasActivePeriod(org.planUntil) : false
  const plan = org ? effectivePlan(org) : 'standard'
  const max = PLANS[plan].maxListings

  return (
    <>
      <PageHeader title={p.title} description={p.description} />
      <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <Card>
          <CardHeader title={p.current} />
          <CardBody className="flex flex-col gap-3">
            <p className="text-2xl font-semibold">{p.names[plan]}</p>
            <p className="text-sm">{active && org?.planUntil ? fmt(p.activeUntil, { date: formatDate(org.planUntil, locale) }) : p.noActive}</p>
            <p className="text-sm text-muted">{max === null ? fmt(p.usageUnlimited, { used }) : fmt(p.usage, { used, max })}</p>
            {max !== null ? (
              <progress className="h-2 w-full accent-brand-600" max={max} value={Math.min(used, max)} aria-label={fmt(p.usage, { used, max })} />
            ) : null}
            <p className="text-xs text-muted">{p.switchRule}</p>
            {active && org?.planUntil ? <p className="text-xs text-muted">{fmt(p.lockedUntil, { date: formatDate(org.planUntil, locale) })}</p> : null}
          </CardBody>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          {PLAN_IDS.map((id) => (
            <PlanCard
              key={id}
              name={p.names[id]}
              price={`${formatMoney(PLANS[id].monthlyPrice, locale)} ${p.perMonth}`}
              features={p.features[id]}
              current={org?.plan === id && active}
              currentLabel={p.current}
            />
          ))}
        </div>
      </div>

      {canPay && org ? (
        <Card className="mt-6">
          <CardHeader title={active ? p.extend : p.buy} />
          <CardBody>
            {providers.length === 0 ? (
              <p className="text-sm text-muted">{p.noProviders}</p>
            ) : (
              <SubscriptionForm providers={providers} defaultPlan={org.plan} lockedPlan={active ? org.plan : null} />
            )}
            <p className="mt-3 text-xs text-muted">{p.returned}</p>
          </CardBody>
        </Card>
      ) : null}

      <Card className="mt-6">
        <CardHeader title={p.premium.title} description={p.premium.description} action={<Badge tone="brand">{fmt(p.premium.price, { price: formatMoney(settings.premiumListingMonthly, locale) })}</Badge>} />
        <CardBody className="flex flex-col gap-4">
          {candidates.some((c) => c.featured) ? (
            <ul className="flex flex-col gap-1 text-sm">
              {candidates
                .filter((c) => c.featured && c.featuredUntil)
                .map((c) => (
                  <li key={c.id} className="flex items-center gap-2">
                    <Check className="size-4 text-accent-600" aria-hidden />
                    <span className="truncate">{c.title}</span>
                    <span className="text-muted">— {fmt(p.premium.activeUntil, { date: formatDate(c.featuredUntil as Date, locale) })}</span>
                  </li>
                ))}
            </ul>
          ) : null}
          {settings.premiumListingMonthly <= 0 ? (
            <p className="text-sm text-muted">{p.premium.unavailable}</p>
          ) : candidates.length === 0 ? (
            <p className="text-sm text-muted">{p.premium.none}</p>
          ) : !canPay ? null : providers.length === 0 ? (
            <p className="text-sm text-muted">{p.noProviders}</p>
          ) : (
            <PremiumForm providers={providers} listings={candidates.map((c) => ({ id: c.id, title: c.title }))} />
          )}
        </CardBody>
      </Card>
    </>
  )
}
