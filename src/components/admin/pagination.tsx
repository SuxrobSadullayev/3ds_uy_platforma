import Link from 'next/link'
import { fmt } from '@/lib/format'
import { getT } from '@/lib/i18n/server'
import { cn } from '@/lib/cn'

type Params = Record<string, string | undefined>

function href(basePath: string, params: Params, page: number): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v)
  if (page > 1) sp.set('page', String(page))
  const qs = sp.toString()
  return qs ? `${basePath}?${qs}` : basePath
}

/** Prev/next pagination that keeps the current filters in the URL. */
export async function Pagination({ basePath, params, page, total, pageSize }: { basePath: string; params: Params; page: number; total: number; pageSize: number }) {
  const t = await getT()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const link = 'rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-surface-2'
  const disabled = 'pointer-events-none opacity-50'
  return (
    <nav aria-label={t.admin.common.pagination} className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <span>
        {fmt(t.admin.common.total, { n: total })} · {fmt(t.admin.common.pageOf, { page: Math.min(page, pages), pages })}
      </span>
      <div className="flex gap-2">
        <Link href={href(basePath, params, page - 1)} className={cn(link, page <= 1 && disabled)} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined}>
          {t.admin.common.prev}
        </Link>
        <Link href={href(basePath, params, page + 1)} className={cn(link, page >= pages && disabled)} aria-disabled={page >= pages} tabIndex={page >= pages ? -1 : undefined}>
          {t.admin.common.next}
        </Link>
      </div>
    </nav>
  )
}

export { href as pageHref }
