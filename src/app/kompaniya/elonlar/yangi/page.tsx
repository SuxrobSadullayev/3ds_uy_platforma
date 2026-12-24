import { ListingWizard } from '@/components/company/listing-wizard'
import { PageHeader } from '@/components/ui/card'
import { EMPTY_LISTING } from '@/lib/company/listing-schema'
import { getT } from '@/lib/i18n/server'
import { getCompanyPage } from '@/server/company/context'

export const metadata = { title: "Yangi e'lon" }

export default async function NewListingPage() {
  const { orgState } = await getCompanyPage()
  const t = await getT()
  return (
    <>
      <PageHeader title={t.company.wizard.createTitle} description={t.company.wizard.createDescription} />
      {/* The layout explains why; creating is blocked here and in saveListing. */}
      {orgState === 'active' ? <ListingWizard initialValues={EMPTY_LISTING} media={[]} canWrite /> : null}
    </>
  )
}
