import { Check, Minus } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { CompareRemoveButton } from '@/components/catalog/compare-button'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, PageHeader } from '@/components/ui/card'
import { getCurrentUser } from '@/lib/auth/session'
import { parseCompareIds } from '@/lib/catalog/pricing'
import type { CatalogItem } from '@/lib/catalog/types'
import { formatMoney, formatNumber } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { getCatalogItems } from '@/server/properties/queries'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t.catalog.compare.title, robots: { index: false } }
}

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string | string[] }> }) {
  const [{ ids }, t, locale, user] = await Promise.all([searchParams, getT(), getLocale(), getCurrentUser()])
  const items = await getCatalogItems(parseCompareIds(ids), user?.id ?? null)
  const c = t.catalog.compare
  const yes = (v: boolean) =>
    v ? (
      <>
        <Check className="size-5 text-accent-600" aria-hidden />
        <span className="sr-only">{c.yes}</span>
      </>
    ) : (
      <>
        <Minus className="size-5 text-muted" aria-hidden />
        <span className="sr-only">{c.no}</span>
      </>
    )
  const rows: [string, (i: CatalogItem) => ReactNode][] = [
    [c.rows.price, (i) => formatMoney(i.price, locale) + (i.dealType === 'rent' ? t.common.units.perMonth : '')],
    [c.rows.pricePerM2, (i) => (i.pricePerM2 !== null ? formatMoney(i.pricePerM2, locale) : '—')],
    [c.rows.area, (i) => `${formatNumber(i.areaM2)} ${t.common.units.m2}`],
    [c.rows.rooms, (i) => (i.rooms > 0 ? i.rooms : '—')],
    [c.rows.floor, (i) => (i.floor !== null ? `${i.floor}${i.totalFloors ? ` / ${i.totalFloors}` : ''}` : '—')],
    [c.rows.year, (i) => i.yearBuilt ?? '—'],
    [c.rows.type, (i) => t.common.propertyTypes[i.type]],
    [c.rows.district, (i) => `${i.district}, ${i.region}`],
    [c.rows.mortgage, (i) => yes(i.mortgageAvailable)],
    [c.rows.installment, (i) => (i.installmentMonths ? `${i.installmentMonths} ${t.common.units.month}` : yes(false))],
    [c.rows.r2o, (i) => yes(i.r2oEnabled)],
    [c.rows.model3d, (i) => yes(i.has3d)],
    [c.rows.tour360, (i) => yes(i.has360)],
  ]
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageHeader title={c.title} description={c.subtitle} />
      {items.length === 0 ? (
        <EmptyState title={c.empty} text={c.emptyText} action={<ButtonLink href="/mulklar">{t.catalog.favorites.browse}</ButtonLink>} />
      ) : (
        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <table className="w-full min-w-[640px] table-fixed text-sm">
            <caption className="sr-only">{c.title}</caption>
            <thead>
              <tr>
                <td className="w-40 border-b border-border p-4" />
                {items.map((i) => (
                  <th key={i.id} scope="col" className="border-b border-border p-4 text-left align-top font-normal">
                    <div className="relative mb-2 aspect-[4/3] overflow-hidden rounded-lg bg-surface-2">
                      {i.coverUrl ? <Image src={i.coverUrl} alt="" fill sizes="300px" className="object-cover" /> : null}
                    </div>
                    <Link href={`/mulklar/${i.id}`} className="font-semibold hover:underline">
                      {i.title}
                    </Link>
                    <div className="mt-2">
                      <CompareRemoveButton propertyId={i.id} ids={items.map((x) => x.id)} />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, cell]) => (
                <tr key={label} className="even:bg-surface-2/50">
                  <th scope="row" className="border-b border-border p-4 text-left font-medium text-muted">
                    {label}
                  </th>
                  {items.map((i) => (
                    <td key={i.id} className="border-b border-border p-4 tabular-nums">
                      {cell(i)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
