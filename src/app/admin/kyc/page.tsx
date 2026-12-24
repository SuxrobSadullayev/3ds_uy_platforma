import Link from 'next/link'
import { ActionForm } from '@/components/admin/action-form'
import { Pagination } from '@/components/admin/pagination'
import { RevealNumber } from '@/components/admin/reveal-number'
import { LinkTabs } from '@/components/admin/tabs'
import { statusTone } from '@/components/admin/tones'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, EmptyState, PageHeader } from '@/components/ui/card'
import { Field, Textarea } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { maskTail, PAGE_SIZE, parsePage } from '@/lib/admin/shape'
import { requirePageUser } from '@/lib/auth/rbac'
import { fmt, formatDateTime } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { objectUrl } from '@/lib/services/storage'
import { approveKyc, rejectKyc } from '@/server/admin/actions'
import { listKyc } from '@/server/admin/queries'

type SP = Promise<Record<string, string | string[] | undefined>>

const IMAGE_EXT = /\.(jpe?g|png|webp)$/i

export default async function AdminKyc({ searchParams }: { searchParams: SP }) {
  await requirePageUser('super_admin')
  const sp = await searchParams
  const tab = sp.tab === 'reviewed' ? 'reviewed' : 'pending'
  const page = parsePage(sp.page)
  const [t, locale, { rows, total }] = await Promise.all([getT(), getLocale(), listKyc(tab, page)])
  const k = t.admin.kyc
  // Short-lived signed URLs (10 min) generated per render, never stored.
  const files = tab === 'pending' ? await Promise.all(rows.map((r) => (r.fileKey ? objectUrl(r.fileKey, { private: true }) : null))) : []

  return (
    <>
      <PageHeader title={k.title} description={k.subtitle} />
      <LinkTabs
        label={k.title}
        items={[
          { href: '/admin/kyc', label: k.pendingTab, active: tab === 'pending' },
          { href: '/admin/kyc?tab=reviewed', label: k.reviewedTab, active: tab === 'reviewed' },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState title={tab === 'pending' ? k.empty : k.emptyReviewed} />
      ) : tab === 'pending' ? (
        <ul className="flex flex-col gap-6">
          {rows.map((r, i) => {
            const url = files[i]
            return (
              <li key={r.id}>
                <Card>
                  <CardBody className="grid gap-6 lg:grid-cols-[16rem_1fr_18rem]">
                    <div>
                      <p className="mb-2 text-sm text-muted">{k.photo}</p>
                      {!url || !r.fileKey ? (
                        <p className="text-sm text-warning">{k.noFile}</p>
                      ) : IMAGE_EXT.test(r.fileKey) ? (
                        <a href={url} target="_blank" rel="noopener noreferrer" className="block">
                          {/* eslint-disable-next-line @next/next/no-img-element -- signed private URL, must not go through the image optimizer cache */}
                          <img src={url} alt={fmt(k.photoAlt, { name: r.userName })} className="max-h-48 w-full rounded-lg border border-border object-contain" referrerPolicy="no-referrer" />
                        </a>
                      ) : (
                        <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-200">
                          {k.openFile}
                        </a>
                      )}
                    </div>
                    <dl className="grid content-start gap-3 text-sm">
                      <div>
                        <dt className="text-muted">{k.user}</dt>
                        <dd>
                          <Link href={`/admin/foydalanuvchilar/${r.userId}`} className="font-medium hover:underline">{r.userName}</Link>
                          <div className="text-xs text-muted">{r.userEmail} · {t.common.roles[r.userRole]}</div>
                        </dd>
                      </div>
                      <div><dt className="text-muted">{k.docType}</dt><dd>{r.documentType}</dd></div>
                      <div>
                        <dt className="text-muted">{k.docNumber}</dt>
                        <dd>
                          <RevealNumber submissionId={r.id} last4={r.documentLast4} />
                          <p className="mt-1 text-xs text-muted">{k.revealHint}</p>
                        </dd>
                      </div>
                      <div><dt className="text-muted">{k.submitted}</dt><dd>{formatDateTime(r.createdAt, locale)}</dd></div>
                    </dl>
                    <div className="flex flex-col gap-5 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                      <ActionForm action={approveKyc} hidden={{ submissionId: r.id }} submitLabel={k.approve} variant="accent" success={k.approved} />
                      <ActionForm action={rejectKyc} hidden={{ submissionId: r.id }} submitLabel={k.reject} variant="danger" success={k.rejected}>
                        <Field id={`note-${r.id}`} label={k.rejectNote}>
                          <Textarea id={`note-${r.id}`} name="note" required minLength={3} maxLength={1000} />
                        </Field>
                      </ActionForm>
                    </div>
                  </CardBody>
                </Card>
              </li>
            )
          })}
        </ul>
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>{k.user}</Th>
                <Th>{k.docType}</Th>
                <Th>{k.docNumber}</Th>
                <Th>{k.status}</Th>
                <Th>{k.reviewed}</Th>
                <Th>{k.reviewer}</Th>
                <Th>{t.admin.common.note}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td><Link href={`/admin/foydalanuvchilar/${r.userId}`} className="hover:underline">{r.userName}</Link></Td>
                  <Td>{r.documentType}</Td>
                  <Td className="font-mono">{maskTail(r.documentLast4)}</Td>
                  <Td><Badge tone={statusTone(r.status)}>{t.admin.kycStatus[r.status]}</Badge></Td>
                  <Td className="whitespace-nowrap">{r.reviewedAt ? formatDateTime(r.reviewedAt, locale) : t.admin.common.none}</Td>
                  <Td className="text-xs">{r.reviewerEmail ?? t.admin.common.none}</Td>
                  <Td className="max-w-64 text-xs">{r.note ?? t.admin.common.none}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      <Pagination basePath="/admin/kyc" params={{ tab: tab === 'reviewed' ? 'reviewed' : undefined }} page={page} total={total} pageSize={PAGE_SIZE} />
    </>
  )
}
