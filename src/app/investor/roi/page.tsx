import type { Metadata } from 'next'
import { RoiCalculator } from '@/components/investor/roi-calculator'
import { PageHeader } from '@/components/ui/card'
import { getT } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).investor.roi.title }
}

export default async function RoiPage() {
  const t = await getT()
  return (
    <>
      <PageHeader title={t.investor.roi.title} description={t.investor.roi.subtitle} />
      <RoiCalculator />
    </>
  )
}
