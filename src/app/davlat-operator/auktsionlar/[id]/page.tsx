import { ExternalLink, FileText } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AuctionStatusBadge } from '@/components/auction/status-badge'
import { CancelAuctionDialog, FinalizeForm, ScheduleForm } from '@/components/operator/auction-actions'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { upliftPercent } from '@/lib/auction/rules'
import { fmt, formatDate, formatDateTime, formatMoney, formatPhone } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'
import { getManagedAuction, listAuctionDocuments, listBidsWithIdentity, listParticipantsWithIdentity } from '@/server/auctions/queries'

export const dynamic = 'force-dynamic'

const KYC_TONE = { none: 'neutral', pending: 'warning', verified: 'success', rejected: 'danger' } as const
const DEPOSIT_TONE = { pending: 'warning', paid: 'success', refunded: 'neutral', forfeited: 'danger' } as const

export default async function OperatorAuctionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser('state_operator')
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const a = await getManagedAuction(id, user)
  if (!a) notFound()
  const [t, locale, participants, bidRows, docs] = await Promise.all([
    getT(),
    getLocale(),
    listParticipantsWithIdentity(a.id),
    listBidsWithIdentity(a.id),
    listAuctionDocuments(a.id),
  ])
  const d = t.operator.detail
  const winner = a.winnerId ? participants.find((p) => p.userId === a.winnerId) : undefined
  const paidCount = participants.filter((p) => p.depositStatus !== 'pending').length
  const hasResult = a.status === 'ended' || a.status === 'finalized'

  return (
    <>
      <PageHeader
        title={a.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {fmt(t.auction.card.lot, { n: a.lotNumber })}
            <AuctionStatusBadge status={a.status} />
            <Badge tone="brand">{t.auction.types[a.type]}</Badge>
          </span>
        }
        actions={
          <ButtonLink href={`/auktsion/${a.id}`} variant="outline">
            <ExternalLink aria-hidden />
            {d.publicPage}
          </ButtonLink>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title={d.summary} />
            <CardBody>
              <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                <Item label={t.auction.detail.startsAt} value={formatDateTime(a.startsAt, locale)} />
                <Item label={t.auction.detail.endsAt} value={formatDateTime(a.endsAt, locale)} />
                <Item label={t.auction.detail.startingPrice} value={formatMoney(a.startingPrice, locale)} />
                <Item label={t.auction.detail.minIncrement} value={formatMoney(a.minIncrement, locale)} />
                <Item label={t.auction.detail.deposit} value={formatMoney(a.depositAmount, locale)} />
                <Item label={t.auction.detail.fee} value={formatMoney(a.participationFee, locale)} />
                <Item label={t.auction.live.bids} value={String(a.bidCount)} />
                <Item label={d.participants} value={`${paidCount} / ${participants.length}`} />
                {hasResult ? (
                  <>
                    <Item label={d.winner} value={winner ? `${winner.fullName} (${winner.alias})` : d.noWinner} />
                    {winner ? (
                      <>
                        <Item label={d.finalPrice} value={formatMoney(a.currentPrice, locale)} />
                        <Item label={d.uplift} value={`${upliftPercent(a.currentPrice, a.startingPrice)}%`} />
                        {a.paymentDueAt ? <Item label={d.paymentDue} value={formatDateTime(a.paymentDueAt, locale)} /> : null}
                      </>
                    ) : null}
                  </>
                ) : null}
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={d.participants} />
            {participants.length === 0 ? (
              <CardBody>
                <p className="text-sm text-muted">{d.noParticipants}</p>
              </CardBody>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>{d.columns.name}</Th>
                    <Th>{d.columns.contact}</Th>
                    <Th>{d.columns.kyc}</Th>
                    <Th>{d.columns.deposit}</Th>
                    <Th>{d.columns.registered}</Th>
                  </tr>
                </thead>
                <tbody>
                  {participants.map((p) => (
                    <tr key={p.userId}>
                      <Td>
                        <span className="font-medium">{p.fullName}</span>
                        {p.userId === a.winnerId ? <Badge tone="success" className="ml-2">{d.winnerMark}</Badge> : null}
                        <span className="block text-xs text-muted">{p.alias}</span>
                      </Td>
                      <Td className="text-xs">
                        {p.email}
                        {p.phone ? <span className="block text-muted">{formatPhone(p.phone)}</span> : null}
                      </Td>
                      <Td>
                        <Badge tone={KYC_TONE[p.kycStatus]}>{d.kyc[p.kycStatus]}</Badge>
                      </Td>
                      <Td>
                        <Badge tone={DEPOSIT_TONE[p.depositStatus]}>{d.deposit[p.depositStatus]}</Badge>
                      </Td>
                      <Td className="text-xs whitespace-nowrap text-muted">{formatDateTime(p.registeredAt, locale)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>

          <Card>
            <CardHeader title={d.bids} description={d.bidsHint} />
            {bidRows.length === 0 ? (
              <CardBody>
                <p className="text-sm text-muted">{d.noBids}</p>
              </CardBody>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>{d.columns.time}</Th>
                    <Th>{d.columns.name}</Th>
                    <Th className="text-right">{d.columns.amount}</Th>
                  </tr>
                </thead>
                <tbody>
                  {bidRows.map((b) => (
                    <tr key={b.id} className={b.id === a.winningBidId ? 'bg-accent-50 dark:bg-accent-700/20' : undefined}>
                      <Td className="text-xs whitespace-nowrap text-muted">{formatDateTime(b.createdAt, locale)}</Td>
                      <Td>
                        {b.fullName}
                        {b.alias ? <span className="block text-xs text-muted">{b.alias}</span> : null}
                      </Td>
                      <Td className="text-right font-medium tabular-nums whitespace-nowrap">{formatMoney(b.amount, locale)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader title={d.actions} />
            <CardBody className="space-y-4">
              {a.status === 'draft' ? (
                <>
                  <ButtonLink href={`/davlat-operator/auktsionlar/${a.id}/tahrirlash`} variant="outline" className="w-full">
                    {d.edit}
                  </ButtonLink>
                  <ScheduleForm id={a.id} />
                </>
              ) : null}
              {a.status === 'ended' ? <FinalizeForm id={a.id} hasWinner={!!a.winnerId} /> : null}
              {a.status !== 'finalized' && a.status !== 'cancelled' ? <CancelAuctionDialog id={a.id} /> : null}
              {a.status === 'finalized' || a.status === 'cancelled' ? <AuctionStatusBadge status={a.status} /> : null}
            </CardBody>
          </Card>
          {docs.length > 0 ? (
            <Card>
              <CardHeader title={d.protocol} />
              <CardBody>
                <ul className="space-y-2 text-sm">
                  {docs.map((doc) => (
                    <li key={doc.id}>
                      <Link href={`/bitimlar/hujjat/${doc.id}`} className="flex items-center gap-2 font-medium text-brand-600 hover:underline dark:text-brand-200">
                        <FileText className="size-4" aria-hidden />
                        {doc.title}
                      </Link>
                      <span className="ml-6 text-xs text-muted">{formatDate(doc.createdAt, locale)}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          ) : null}
        </aside>
      </div>
    </>
  )
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  )
}
