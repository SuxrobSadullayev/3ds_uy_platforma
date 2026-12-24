import { Download } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PrintButton } from '@/components/deals/print-button'
import { Badge } from '@/components/ui/badge'
import { requirePageUser } from '@/lib/auth/rbac'
import { formatDateTime } from '@/lib/format'
import { getLocale, getT } from '@/lib/i18n/server'
import { uuid } from '@/lib/validation/common'
import { getDocumentForUser } from '@/server/documents/service'

export const metadata = { title: 'Hujjat', robots: { index: false } }

// Print only the document: hide the site chrome and the toolbar.
const PRINT_CSS = '@media print { body > * { visibility: hidden } #document-print, #document-print * { visibility: visible } #document-print { position: absolute; inset: 0 auto auto 0; width: 100% } }'

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser()
  const { id } = await params
  if (!uuid.safeParse(id).success) notFound()
  const [t, locale, found] = await Promise.all([getT(), getLocale(), getDocumentForUser(id, user)])
  if (!found) notFound()
  const { doc, signatures, access } = found
  const d = t.deals.documents
  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={access.link} className="text-sm text-brand-600 hover:underline dark:text-brand-200">
          ← {d.back}
        </Link>
        <div className="flex flex-wrap gap-2">
          <PrintButton />
          <a
            href={`/api/documents/${doc.id}`}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2"
          >
            <Download className="size-4" aria-hidden />
            {d.download}
          </a>
        </div>
      </div>
      <article id="document-print" className="rounded-card border border-border bg-surface p-6 shadow-sm sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <p className="mb-1 text-xs uppercase tracking-wide text-muted">{t.deals.documents.kinds[doc.kind]}</p>
        <h1 className="sr-only">{doc.title}</h1>
        <pre className="whitespace-pre-wrap break-words font-serif text-[15px] leading-relaxed text-fg">{doc.body}</pre>
        <section className="mt-8 border-t border-border pt-4 text-sm" aria-labelledby="sig-heading">
          <h2 id="sig-heading" className="font-semibold">
            {d.signatures}
          </h2>
          {signatures.length === 0 ? (
            <p className="mt-1 text-muted">{d.noSignatures}</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1">
              {signatures.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{s.fullName}</span>
                  <Badge tone="success">{s.method === 'eimzo' ? d.methodEimzo : d.methodPlatform}</Badge>
                  <span className="text-muted">{formatDateTime(s.signedAt, locale)}</span>
                </li>
              ))}
            </ul>
          )}
          <dl className="mt-4 grid gap-1 text-xs text-muted">
            <div>
              <dt className="inline">{d.hash}: </dt>
              <dd className="inline break-all font-mono">{doc.sha256}</dd>
            </div>
            <div>
              <dt className="inline">{d.createdAt}: </dt>
              <dd className="inline">{formatDateTime(doc.createdAt, locale)}</dd>
            </div>
            <div>
              <dt className="inline">ID: </dt>
              <dd className="inline font-mono">{doc.id}</dd>
            </div>
          </dl>
        </section>
      </article>
    </>
  )
}
