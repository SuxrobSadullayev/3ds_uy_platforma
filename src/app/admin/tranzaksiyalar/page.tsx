import Link from 'next/link'
import { FilterForm } from '@/components/admin/filter-form'
import { Pagination } from '@/components/admin/pagination'
import { LinkTabs } from '@/components/admin/tabs'
import { statusTone } from '@/components/admin/tones'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, EmptyState, PageHeader } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { parseLocalDate } from '@/lib/admin/period'
import { PAGE_SIZE, parsePage, pickEnum, pickString } from '@/lib/admin/shape'
import { requirePageUser } from '@/lib/auth/rbac'
import { schema } from '@/lib/db'
import { fmt, formatDateTime, formatMoney, type Locale } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { getLocale, getT } from '@/lib/i18n/server'
import { listDeals, listPayments } from '@/server/admin/queries'

type SP = Promise<Record<string, string | string[] | undefined>>
type Ctx = { t: Dictionary; locale: Locale }

const dateParam = (raw: string | string[] | undefined) => {
  const v = pickString(raw, 10)
  return v && parseLocalDate(v) ? v : undefined
}

export default async function AdminTransactions({ searchParams }: { searchParams: SP }) {
  await requirePageUser('super_admin')
  const sp = await searchParams
  const tab = sp.tab === 'deals' ? 'deals' : 'payments'
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const x = t.admin.tx
  return (
    <>
      <PageHeader title={x.title} description={x.subtitle} />
      <LinkTabs
        label={x.title}
        items={[
          { href: '/admin/tranzaksiyalar', label: x.paymentsTab, active: tab === 'payments' },
          { href: '/admin/tranzaksiyalar?tab=deals', label: x.dealsTab, active: tab === 'deals' },
        ]}
      />
      {tab === 'payments' ? <Payments sp={sp} t={t} locale={locale} /> : <Deals sp={sp} t={t} locale={locale} />}
    </>
  )
}

function DateFields({ from, to, t }: { from?: string; to?: string; t: Dictionary }) {
  return (
    <>
      <Field id="from" label={t.admin.common.from}>
        <Input id="from" name="from" type="date" defaultValue={from} />
      </Field>
      <Field id="to" label={t.admin.common.to}>
        <Input id="to" name="to" type="date" defaultValue={to} />
      </Field>
    </>
  )
}

async function Payments({ sp, t, locale }: { sp: Awaited<SP> } & Ctx) {
  const x = t.admin.tx
  const f = {
    purpose: pickEnum(sp.purpose, schema.paymentPurpose.enumValues),
    provider: pickEnum(sp.provider, schema.paymentProvider.enumValues),
    status: pickEnum(sp.status, schema.paymentStatus.enumValues),
    from: dateParam(sp.from),
    to: dateParam(sp.to),
  }
  const page = parsePage(sp.page)
  const { rows, total, sum } = await listPayments({ ...f, page })
  const qs = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => !!e[1])).toString()
  return (
    <>
      <FilterForm basePath="/admin/tranzaksiyalar">
        <Field id="purpose" label={x.purpose}>
          <Select id="purpose" name="purpose" defaultValue={f.purpose ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {schema.paymentPurpose.enumValues.map((v) => <option key={v} value={v}>{t.admin.purposes[v]}</option>)}
          </Select>
        </Field>
        <Field id="provider" label={x.provider}>
          <Select id="provider" name="provider" defaultValue={f.provider ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {schema.paymentProvider.enumValues.map((v) => <option key={v} value={v}>{t.admin.providers[v]}</option>)}
          </Select>
        </Field>
        <Field id="status" label={x.status}>
          <Select id="status" name="status" defaultValue={f.status ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {schema.paymentStatus.enumValues.map((v) => <option key={v} value={v}>{t.admin.paymentStatus[v]}</option>)}
          </Select>
        </Field>
        <DateFields from={f.from} to={f.to} t={t} />
      </FilterForm>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="text-muted">{fmt(t.admin.common.total, { n: total })} · {formatMoney(sum, locale)}</span>
        <ButtonLink href={`/admin/tranzaksiyalar/csv${qs ? `?${qs}` : ''}`} variant="outline" size="sm" prefetch={false}>
          {t.admin.common.exportCsv}
        </ButtonLink>
      </div>
      {rows.length === 0 ? (
        <EmptyState title={x.emptyPayments} />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>{x.created}</Th>
                <Th>{x.user}</Th>
                <Th>{x.purpose}</Th>
                <Th>{x.provider}</Th>
                <Th className="text-right">{x.amount}</Th>
                <Th>{x.status}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap">
                    <Link href={`/admin/tranzaksiyalar/${r.id}`} className="hover:underline">{formatDateTime(r.createdAt, locale)}</Link>
                  </Td>
                  <Td>
                    <Link href={`/admin/foydalanuvchilar/${r.userId}`} className="hover:underline">{r.userName}</Link>
                    <div className="text-xs text-muted">{r.userEmail}</div>
                  </Td>
                  <Td>{t.admin.purposes[r.purpose]}</Td>
                  <Td>{t.admin.providers[r.provider]}</Td>
                  <Td className="text-right whitespace-nowrap tabular-nums">{formatMoney(r.amount, locale)}</Td>
                  <Td><Badge tone={statusTone(r.status)}>{t.admin.paymentStatus[r.status]}</Badge></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      <Pagination basePath="/admin/tranzaksiyalar" params={f} page={page} total={total} pageSize={PAGE_SIZE} />
    </>
  )
}

async function Deals({ sp, t, locale }: { sp: Awaited<SP> } & Ctx) {
  const x = t.admin.tx
  const f = { status: pickEnum(sp.status, schema.dealStatus.enumValues), from: dateParam(sp.from), to: dateParam(sp.to) }
  const page = parsePage(sp.page)
  const { rows, total } = await listDeals({ ...f, page })
  return (
    <>
      <FilterForm basePath="/admin/tranzaksiyalar" hidden={{ tab: 'deals' }}>
        <Field id="status" label={x.status}>
          <Select id="status" name="status" defaultValue={f.status ?? ''}>
            <option value="">{t.admin.common.all}</option>
            {schema.dealStatus.enumValues.map((v) => <option key={v} value={v}>{t.admin.dealStatus[v]}</option>)}
          </Select>
        </Field>
        <DateFields from={f.from} to={f.to} t={t} />
      </FilterForm>
      {rows.length === 0 ? (
        <EmptyState title={x.emptyDeals} />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>{x.created}</Th>
                <Th>{x.property}</Th>
                <Th>{x.buyer}</Th>
                <Th>{x.seller}</Th>
                <Th className="text-right">{x.amount}</Th>
                <Th className="text-right">{x.commission}</Th>
                <Th>{x.status}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap">{formatDateTime(r.createdAt, locale)}</Td>
                  <Td><Link href={`/mulklar/${r.propertyId}`} className="hover:underline">{r.propertyTitle}</Link></Td>
                  <Td><Link href={`/admin/foydalanuvchilar/${r.buyerId}`} className="hover:underline">{r.buyerName}</Link></Td>
                  <Td><Link href={`/admin/foydalanuvchilar/${r.sellerId}`} className="hover:underline">{r.sellerName}</Link></Td>
                  <Td className="text-right whitespace-nowrap tabular-nums">{formatMoney(r.amount, locale)}</Td>
                  <Td className="text-right whitespace-nowrap tabular-nums">{formatMoney(r.commissionAmount, locale)}</Td>
                  <Td>
                    <Badge tone={statusTone(r.status)}>{t.admin.dealStatus[r.status]}</Badge>
                    {r.completedAt ? <div className="mt-1 text-xs text-muted">{formatDateTime(r.completedAt, locale)}</div> : null}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      <Pagination basePath="/admin/tranzaksiyalar" params={{ tab: 'deals', ...f }} page={page} total={total} pageSize={PAGE_SIZE} />
    </>
  )
}
