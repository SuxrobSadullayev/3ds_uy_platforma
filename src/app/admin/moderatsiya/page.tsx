import Link from 'next/link'
import { ActionForm } from '@/components/admin/action-form'
import { FilterForm } from '@/components/admin/filter-form'
import { Pagination } from '@/components/admin/pagination'
import { LinkTabs } from '@/components/admin/tabs'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, EmptyState, PageHeader } from '@/components/ui/card'
import { Field, Input, Textarea } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { PAGE_SIZE, parsePage, pickString } from '@/lib/admin/shape'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDate, formatDateTime, formatMoney, formatNumber, formatPhone, type Locale } from '@/lib/format'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { getLocale, getT } from '@/lib/i18n/server'
import { publicMediaUrl } from '@/lib/services/storage'
import { approveProperty, rejectProperty, unpublishProperty } from '@/server/admin/actions'
import { listActiveProperties, listPendingProperties, MODERATION_PAGE_SIZE } from '@/server/admin/queries'

type SP = Promise<Record<string, string | string[] | undefined>>

export default async function AdminModeration({ searchParams }: { searchParams: SP }) {
  await requirePageUser('super_admin')
  const sp = await searchParams
  const tab = sp.tab === 'active' ? 'active' : 'pending'
  const page = parsePage(sp.page)
  const q = pickString(sp.q, 100)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const m = t.admin.moderation
  return (
    <>
      <PageHeader title={m.title} description={m.subtitle} />
      <LinkTabs
        label={m.title}
        items={[
          { href: '/admin/moderatsiya', label: m.pendingTab, active: tab === 'pending' },
          { href: '/admin/moderatsiya?tab=active', label: m.activeTab, active: tab === 'active' },
        ]}
      />
      {tab === 'pending' ? <Pending page={page} t={t} locale={locale} /> : <Active page={page} q={q} t={t} locale={locale} />}
    </>
  )
}

type Ctx = { t: Dictionary; locale: Locale }

async function Pending({ page, t, locale }: { page: number } & Ctx) {
  const m = t.admin.moderation
  const { rows, total } = await listPendingProperties(page)
  if (rows.length === 0) return <EmptyState title={m.empty} />
  return (
    <>
      <ul className="flex flex-col gap-6">
        {rows.map(({ property: p, media, ownerName, ownerEmail, ownerPhone, orgName }) => {
          const pictures = media.filter((x) => x.kind === 'image' || x.kind === 'floorplan')
          const others = media.filter((x) => x.kind !== 'image' && x.kind !== 'floorplan')
          return (
            <li key={p.id}>
              <Card>
                <CardBody className="grid gap-6 lg:grid-cols-[1fr_18rem]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold">{p.title}</h2>
                      <Badge>{t.common.propertyTypes[p.type]}</Badge>
                      <Badge tone="brand">{t.common.dealTypes[p.dealType]}</Badge>
                    </div>
                    <p className="mt-1 text-xl font-semibold tabular-nums">
                      {formatMoney(p.price, locale)}
                      {p.dealType === 'rent' ? t.common.units.perMonth : ''}
                    </p>

                    <h3 className="sr-only">{m.media}</h3>
                    {media.length === 0 ? (
                      <p className="mt-3 text-sm text-warning">{m.noMedia}</p>
                    ) : (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {pictures.slice(0, 8).map((x) => (
                          <a key={x.id} href={publicMediaUrl(x.storageKey)} target="_blank" rel="noopener noreferrer" className="block">
                            {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs may be on any CDN host; no next/image domain config */}
                            <img src={publicMediaUrl(x.storageKey)} alt={`${p.title} — ${m.mediaKinds[x.kind]}`} loading="lazy" className="size-24 rounded-lg border border-border object-cover" />
                          </a>
                        ))}
                        {others.map((x) => (
                          <a key={x.id} href={publicMediaUrl(x.storageKey)} target="_blank" rel="noopener noreferrer" className="flex size-24 items-center justify-center rounded-lg border border-border bg-surface-2 p-2 text-center text-xs hover:underline">
                            {m.mediaKinds[x.kind]}
                          </a>
                        ))}
                      </div>
                    )}

                    <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                      <div><dt className="text-muted">{m.address}</dt><dd>{p.region}, {p.district}, {p.address}</dd></div>
                      <div><dt className="text-muted">{m.cadastral}</dt><dd className="font-mono">{p.cadastralNumber ?? t.admin.common.none}</dd></div>
                      <div><dt className="text-muted">{m.area}</dt><dd>{formatNumber(p.areaM2)} {t.common.units.m2}</dd></div>
                      <div><dt className="text-muted">{m.rooms}</dt><dd>{p.rooms}</dd></div>
                      <div><dt className="text-muted">{m.floor}</dt><dd>{p.floor ?? t.admin.common.none}{p.totalFloors ? ` / ${p.totalFloors}` : ''}</dd></div>
                      <div><dt className="text-muted">{m.submitted}</dt><dd>{formatDateTime(p.updatedAt, locale)}</dd></div>
                      <div>
                        <dt className="text-muted">{m.owner}</dt>
                        <dd>
                          <Link href={`/admin/foydalanuvchilar/${p.ownerId}`} className="hover:underline">{ownerName}</Link>
                          <div className="text-xs text-muted">{ownerEmail}{ownerPhone ? ` · ${formatPhone(ownerPhone)}` : ''}</div>
                        </dd>
                      </div>
                      {orgName ? <div><dt className="text-muted">{m.org}</dt><dd>{orgName}</dd></div> : null}
                      {p.tour360Url ? (
                        <div><dt className="text-muted">{m.tour360}</dt><dd><a href={p.tour360Url} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand-600 hover:underline dark:text-brand-200">{p.tour360Url}</a></dd></div>
                      ) : null}
                    </dl>
                    <details className="mt-3 text-sm">
                      <summary className="cursor-pointer text-muted">{m.description}</summary>
                      <p className="mt-2 whitespace-pre-line">{p.description}</p>
                    </details>
                  </div>

                  <div className="flex flex-col gap-5 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                    <ActionForm action={approveProperty} hidden={{ propertyId: p.id }} submitLabel={m.approve} variant="accent" success={m.approved} />
                    <ActionForm action={rejectProperty} hidden={{ propertyId: p.id }} submitLabel={m.reject} variant="danger" success={m.rejected}>
                      <Field id={`note-${p.id}`} label={m.rejectNote} hint={m.rejectNoteHint}>
                        <Textarea id={`note-${p.id}`} name="note" required minLength={3} maxLength={1000} />
                      </Field>
                    </ActionForm>
                  </div>
                </CardBody>
              </Card>
            </li>
          )
        })}
      </ul>
      <Pagination basePath="/admin/moderatsiya" params={{}} page={page} total={total} pageSize={MODERATION_PAGE_SIZE} />
    </>
  )
}

async function Active({ page, q, t, locale }: { page: number; q?: string } & Ctx) {
  const m = t.admin.moderation
  const { rows, total } = await listActiveProperties(q, page)
  return (
    <>
      <FilterForm basePath="/admin/moderatsiya" hidden={{ tab: 'active' }}>
        <Field id="q" label={t.admin.users.search} className="min-w-56 flex-1">
          <Input id="q" name="q" type="search" defaultValue={q} placeholder={m.searchPlaceholder} />
        </Field>
      </FilterForm>
      {rows.length === 0 ? (
        <EmptyState title={m.emptyActive} />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>{t.admin.orgs.name}</Th>
                <Th>{m.owner}</Th>
                <Th>{m.price}</Th>
                <Th>{m.published}</Th>
                <Th>{t.admin.common.actions}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <Link href={`/mulklar/${r.id}`} className="font-medium hover:underline">{r.title}</Link>
                    <div className="text-xs text-muted">{t.common.propertyTypes[r.type]} · {t.common.dealTypes[r.dealType]} · {r.region}</div>
                  </Td>
                  <Td><Link href={`/admin/foydalanuvchilar/${r.ownerId}`} className="hover:underline">{r.ownerName}</Link></Td>
                  <Td className="whitespace-nowrap tabular-nums">{formatMoney(r.price, locale)}</Td>
                  <Td className="whitespace-nowrap">{r.publishedAt ? formatDate(r.publishedAt, locale) : t.admin.common.none}</Td>
                  <Td className="min-w-56">
                    <ActionForm action={unpublishProperty} hidden={{ propertyId: r.id }} submitLabel={m.unpublish} variant="outline" confirm={m.unpublishConfirm} success={m.unpublished}>
                      <label className="sr-only" htmlFor={`un-${r.id}`}>{m.unpublishNote}</label>
                      <Input id={`un-${r.id}`} name="note" placeholder={m.unpublishNote} maxLength={1000} className="h-8" />
                    </ActionForm>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      <Pagination basePath="/admin/moderatsiya" params={{ tab: 'active', q }} page={page} total={total} pageSize={PAGE_SIZE} />
    </>
  )
}
