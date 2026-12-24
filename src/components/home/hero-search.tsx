'use client'

import { Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/form'
import { cn } from '@/lib/cn'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { buildSearchQuery } from './search-query'

const TYPES = ['apartment', 'house', 'office', 'shop', 'warehouse', 'under_construction', 'state'] as const
const ROOMS = [1, 2, 3, 4] as const

/** Home hero search. Submits as a plain GET to /mulklar without JS; with JS it drops empty fields first. */
export function HeroSearch({ regions }: { regions: readonly string[] }) {
  const { t } = useI18n()
  const s = t.home.search
  const router = useRouter()
  const id = useId()
  const [deal, setDeal] = useState<'sale' | 'rent'>('sale')

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    router.push(`/mulklar${buildSearchQuery(new FormData(e.currentTarget))}`)
  }

  return (
    <form action="/mulklar" method="get" onSubmit={onSubmit} role="search" aria-label={s.title} className="rounded-card border border-border bg-surface p-4 shadow-lg sm:p-5">
      <fieldset className="mb-4">
        <legend className="sr-only">{s.dealType}</legend>
        <div className="inline-flex rounded-lg bg-surface-2 p-1">
          {(['sale', 'rent'] as const).map((d) => (
            <label
              key={d}
              className={cn(
                'cursor-pointer rounded-md px-4 py-1.5 text-sm font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                deal === d ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
              )}
            >
              <input type="radio" name="dealType" value={d} checked={deal === d} onChange={() => setDeal(d)} className="sr-only" />
              {t.common.dealTypes[d]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.2fr_1.2fr_0.9fr_auto] lg:items-end">
        <Field id={`${id}-type`} label={s.type}>
          <Select id={`${id}-type`} name="type" defaultValue="">
            <option value="">{s.anyType}</option>
            {TYPES.map((v) => (
              <option key={v} value={v}>
                {t.common.propertyTypes[v]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id={`${id}-region`} label={s.region}>
          <Select id={`${id}-region`} name="region" defaultValue="">
            <option value="">{s.anyRegion}</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
        <Field id={`${id}-price`} label={s.maxPrice}>
          <Input id={`${id}-price`} name="priceMax" inputMode="numeric" autoComplete="off" placeholder={s.maxPricePlaceholder} maxLength={20} />
        </Field>
        <Field id={`${id}-rooms`} label={s.rooms}>
          <Select id={`${id}-rooms`} name="rooms" defaultValue="">
            <option value="">{s.anyRooms}</option>
            {ROOMS.map((n) => (
              <option key={n} value={n}>
                {fmt(n === 4 ? s.roomsOptionPlus : s.roomsOption, { n })}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" size="lg" className="h-10 sm:col-span-2 lg:col-span-1">
          <Search aria-hidden />
          {s.submit}
        </Button>
      </div>
    </form>
  )
}
