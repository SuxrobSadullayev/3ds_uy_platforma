'use client'

import { useRef } from 'react'
import { Select } from '@/components/ui/form'
import { CATALOG_SORTS, type CatalogSort } from '@/lib/catalog/filters'
import { useI18n } from '@/lib/i18n/client'

/** GET form that submits on change; the noscript button keeps it usable without JavaScript. */
export function SortSelect({ hidden, value }: { hidden: [string, string][]; value: CatalogSort }) {
  const { t } = useI18n()
  const form = useRef<HTMLFormElement>(null)
  return (
    <form ref={form} method="get" action="/mulklar" className="flex items-center gap-2">
      {hidden.map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor="catalog-sort" className="text-sm text-muted">
        {t.catalog.sort.label}
      </label>
      <Select id="catalog-sort" name="sort" defaultValue={value} className="w-auto" onChange={() => form.current?.requestSubmit()}>
        {CATALOG_SORTS.map((s) => (
          <option key={s} value={s}>
            {t.catalog.sort[s]}
          </option>
        ))}
      </Select>
      <noscript>
        <button type="submit" className="rounded-lg border border-border px-3 py-2 text-sm">
          {t.common.actions.confirm}
        </button>
      </noscript>
    </form>
  )
}
