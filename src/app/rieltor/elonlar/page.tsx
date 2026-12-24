import Link from 'next/link'
import { ActionButton } from '@/components/realtor/action-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader, EmptyState, PageHeader } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatMoney, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { requestAssignment, unassignRealtor } from '@/server/realtor/actions'
import { assignedProperties, searchAssignableProperties } from '@/server/realtor/queries'

export const metadata = { title: "E'lonlar" }

export default async function RealtorListingsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requirePageUser('realtor')
  const q = (await searchParams).q?.trim().slice(0, 100) ?? ''
  const [t, locale, assigned, found] = await Promise.all([
    getT(),
    getLocale(),
    assignedProperties(user.id),
    q.length >= 2 ? searchAssignableProperties(user.id, q) : Promise.resolve(null),
  ])
  const l = t.realtor.listings
  return (
    <>
      <PageHeader title={l.title} description={l.subtitle} />
      {assigned.length === 0 ? (
        <EmptyState title={l.empty} text={l.emptyText} />
      ) : (
        <Card>
          <CardBody className="p-0">
            <Table>
              <thead>
                <tr>
                  <Th>{l.property}</Th>
                  <Th>{l.price}</Th>
                  <Th>{l.status}</Th>
                  <Th className="text-right">{l.commission}</Th>
                  <Th className="hidden text-right sm:table-cell">{l.views}</Th>
                  <Th className="hidden text-right sm:table-cell">{l.inquiries}</Th>
                  <Th>
                    <span className="sr-only">{t.common.actions.more}</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {assigned.map((p) => (
                  <tr key={p.id}>
                    <Td>
                      <Link href={`/mulklar/${p.id}`} className="font-medium text-brand-600 hover:underline dark:text-brand-200">
                        {p.title}
                      </Link>
                      <p className="text-xs text-muted">
                        {p.region}, {p.district} · {t.common.dealTypes[p.dealType]}
                      </p>
                    </Td>
                    <Td className="whitespace-nowrap">{formatMoney(p.price, locale)}</Td>
                    <Td>
                      <Badge tone={p.status === 'active' ? 'success' : 'neutral'}>{t.common.status[p.status]}</Badge>
                    </Td>
                    <Td className="text-right tabular-nums">{formatNumber(p.commissionPercent, 2)}%</Td>
                    <Td className="hidden text-right tabular-nums sm:table-cell">{formatNumber(p.viewsCount, 0)}</Td>
                    <Td className="hidden text-right tabular-nums sm:table-cell">{formatNumber(p.inquiries, 0)}</Td>
                    <Td className="text-right">
                      <ActionButton action={unassignRealtor} input={{ propertyId: p.id, realtorId: user.id }} confirm={l.leaveConfirm} variant="ghost" size="sm">
                        {l.leave}
                      </ActionButton>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      )}
      <Card className="mt-6">
        <CardHeader title={l.requestTitle} description={l.requestText} />
        <CardBody>
          <form className="flex flex-col gap-3 sm:flex-row sm:items-end" role="search">
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor="pq">{l.searchLabel}</Label>
              <Input id="pq" name="q" type="search" defaultValue={q} minLength={2} />
            </div>
            <Button type="submit" variant="outline">
              {t.common.actions.search}
            </Button>
          </form>
          {found ? (
            found.length === 0 ? (
              <p className="mt-4 text-sm text-muted" role="status">
                {l.noResults}
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border" aria-live="polite">
                {found.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <Link href={`/mulklar/${p.id}`} className="font-medium hover:underline">
                        {p.title}
                      </Link>
                      <p className="text-xs text-muted">
                        {p.region}, {p.district} · {formatMoney(p.price, locale)}
                      </p>
                    </div>
                    <ActionButton action={requestAssignment} input={{ propertyId: p.id }} successText={l.requested} size="sm">
                      {l.request}
                    </ActionButton>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </CardBody>
      </Card>
    </>
  )
}
