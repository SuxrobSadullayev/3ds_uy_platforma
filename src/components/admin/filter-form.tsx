import Link from 'next/link'
import type { ReactNode } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { getT } from '@/lib/i18n/server'

/** GET filter form: filters live in the URL so results are shareable and server-rendered. */
export async function FilterForm({ basePath, children, hidden }: { basePath: string; children: ReactNode; hidden?: Record<string, string> }) {
  const t = await getT()
  return (
    <form method="get" action={basePath} role="search" aria-label={t.admin.common.filters} className="mb-4 flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface p-4">
      {Object.entries(hidden ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      <div className="flex gap-2">
        <Button type="submit" size="md">{t.admin.common.apply}</Button>
        <Link href={hidden && Object.keys(hidden).length ? `${basePath}?${new URLSearchParams(hidden).toString()}` : basePath} className={buttonVariants({ variant: 'outline' })}>
          {t.admin.common.reset}
        </Link>
      </div>
    </form>
  )
}
