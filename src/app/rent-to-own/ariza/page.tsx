import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { R2oApplyForm } from '@/components/r2o/apply-form'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader } from '@/components/ui/card'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDate, formatMoney } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { tashkentDateKey } from '@/lib/realtor/calendar'
import { R2O_DEFAULT_MIN_MONTHS, R2O_MAX_TERM_MONTHS } from '@/lib/r2o/schedule'
import { uuid } from '@/lib/validation/common'
import { r2oProperty } from '@/server/r2o/queries'

export const metadata = { title: 'Rent-to-Own arizasi' }

export default async function R2oApplyPage({ searchParams }: { searchParams: Promise<{ propertyId?: string }> }) {
  const { propertyId } = await searchParams
  const user = await requirePageUser()
  const [t, locale, property] = await Promise.all([getT(), getLocale(), uuid.safeParse(propertyId).success && propertyId ? r2oProperty(propertyId) : Promise.resolve(null)])
  const a = t.r2o.apply
  const back = (
    <Link href="/rent-to-own" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
      <ArrowLeft className="size-4" aria-hidden />
      {a.back}
    </Link>
  )
  const problem = !property || !property.monthly ? a.unavailable : property.busy ? a.busy : property.ownerId === user.id ? a.own : null
  if (problem || !property?.monthly) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8">
        {back}
        <EmptyState title={problem ?? a.unavailable} />
      </div>
    )
  }
  const minMonths = Math.min(property.minMonths ?? R2O_DEFAULT_MIN_MONTHS, R2O_MAX_TERM_MONTHS)
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      {back}
      <PageHeader title={a.title} description={property.title} />
      <Card>
        <CardHeader title={<Link href={`/mulklar/${property.id}`} className="hover:underline">{property.title}</Link>} description={`${property.region}, ${property.district}`} />
        <CardBody className="flex flex-col gap-6">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted">{a.price}</dt>
              <dd className="text-lg font-semibold">{formatMoney(property.price, locale)}</dd>
              {property.priceLockUntil ? <dd className="text-xs text-muted">{fmt(t.r2o.landing.lockUntil, { date: formatDate(property.priceLockUntil, locale) })}</dd> : null}
            </div>
            <div>
              <dt className="text-sm text-muted">{a.monthly}</dt>
              <dd className="text-lg font-semibold">{formatMoney(property.monthly, locale)}</dd>
            </div>
          </dl>
          {property.buybackTerms ? (
            <div>
              <h2 className="text-sm font-medium">{a.buybackTerms}</h2>
              <p className="mt-1 whitespace-pre-line text-sm text-muted">{property.buybackTerms}</p>
            </div>
          ) : null}
          {user.kycStatus !== 'verified' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100" role="note">
              <span>{a.kycHint}</span>
              <ButtonLink href="/profil/kyc" size="sm" variant="outline">
                {a.kycLink}
              </ButtonLink>
            </div>
          ) : null}
          <R2oApplyForm propertyId={property.id} price={property.price} monthly={property.monthly} minMonths={minMonths} today={tashkentDateKey(new Date())} />
        </CardBody>
      </Card>
    </div>
  )
}
