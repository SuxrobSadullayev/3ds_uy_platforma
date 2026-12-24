import type { Metadata } from 'next'
import { ValuationForm } from '@/components/avm/valuation-form'
import { PageHeader } from '@/components/ui/card'
import { getT } from '@/lib/i18n/server'
import { knownDistricts } from '@/server/avm/service'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.avm.title, description: t.avm.subtitle }
}

export default async function ValuationPage() {
  const [t, districts] = await Promise.all([getT(), knownDistricts()])
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <PageHeader title={t.avm.title} description={t.avm.subtitle} />
      <ValuationForm districts={districts} />
    </div>
  )
}
