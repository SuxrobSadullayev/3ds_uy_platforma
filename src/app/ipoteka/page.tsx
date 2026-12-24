import { ButtonLink } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/card'
import { MortgagePlanner } from '@/components/mortgage/mortgage-planner'
import { getCurrentUser } from '@/lib/auth/session'
import { getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'
import { activeProducts, mortgageProperty } from '@/server/mortgage/queries'

export const metadata = {
  title: 'Ipoteka kalkulyatori',
  description: "Ipoteka oylik to'lovini hisoblang, O'zbekiston banklari takliflarini solishtiring va onlayn ariza topshiring.",
}

export default async function MortgagePage({ searchParams }: { searchParams: Promise<{ propertyId?: string; productId?: string }> }) {
  const sp = await searchParams
  const propertyId = uuid.safeParse(sp.propertyId).success ? sp.propertyId : undefined
  const [t, user, products, property] = await Promise.all([getT(), getCurrentUser(), activeProducts(), propertyId ? mortgageProperty(propertyId) : Promise.resolve(null)])
  const m = t.bank.mortgage
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <PageHeader
        title={m.title}
        description={m.subtitle}
        actions={
          user ? (
            <ButtonLink href="/ipoteka/arizalar" variant="outline">
              {m.myApps}
            </ButtonLink>
          ) : null
        }
      />
      <MortgagePlanner products={products} property={property} loggedIn={!!user} defaultProductId={sp.productId} />
    </div>
  )
}
