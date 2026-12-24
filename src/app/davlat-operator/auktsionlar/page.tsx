import { OperatorAuctionTable } from '@/components/operator/auction-table'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { Field, Select } from '@/components/ui/form'
import { requirePageUser } from '@/lib/auth/rbac'
import { schema } from '@/lib/db'
import { getLocale, getT } from '@/lib/i18n/server'
import type { AuctionStatus } from '@/lib/auction/rules'
import { listManagedAuctions } from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

const STATUSES = schema.auctionStatus.enumValues

export default async function OperatorAuctionsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requirePageUser('state_operator')
  const [{ status: raw }, t, locale] = await Promise.all([searchParams, getT(), getLocale()])
  const status = STATUSES.includes(raw as AuctionStatus) ? (raw as AuctionStatus) : undefined
  const rows = await listManagedAuctions(user, status)
  const l = t.operator.list
  return (
    <>
      <PageHeader title={l.title} actions={<ButtonLink href="/davlat-operator/yangi">{t.operator.nav.create}</ButtonLink>} />
      <form className="mb-4 flex flex-wrap items-end gap-3" method="get">
        <Field id="status" label={l.filter}>
          <Select id="status" name="status" defaultValue={status ?? ''} className="min-w-48">
            <option value="">{l.all}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.auction.status[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" variant="outline">
          {l.apply}
        </Button>
      </form>
      {rows.length === 0 ? (
        <EmptyState title={l.empty} text={l.emptyText} />
      ) : (
        <Card>
          <OperatorAuctionTable rows={rows} t={t} locale={locale} />
        </Card>
      )}
    </>
  )
}
