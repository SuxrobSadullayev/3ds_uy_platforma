import { Button, ButtonLink } from '@/components/ui/button'
import { Checkbox, Field, Input, Select } from '@/components/ui/form'
import { ROOM_OPTIONS, type CatalogFilters } from '@/lib/catalog/filters'
import { dealType, propertyType } from '@/lib/db/schema'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { REGIONS } from '@/lib/validation/common'

/** Catalog filters as a plain GET form: works without JavaScript. Rendered twice (mobile/desktop), hence idPrefix. */
export function FilterForm({ filters, t, idPrefix }: { filters: CatalogFilters; t: Dictionary; idPrefix: string }) {
  const id = (name: string) => `${idPrefix}-${name}`
  const c = t.catalog.filters
  return (
    <form method="get" action="/mulklar" className="flex flex-col gap-4" role="search" aria-label={c.title}>
      {filters.sort ? <input type="hidden" name="sort" value={filters.sort} /> : null}
      {filters.view ? <input type="hidden" name="view" value={filters.view} /> : null}
      <Field id={id('q')} label={c.query}>
        <Input id={id('q')} name="q" type="search" defaultValue={filters.q} placeholder={c.queryPlaceholder} maxLength={100} />
      </Field>
      <Field id={id('dealType')} label={c.dealType}>
        <Select id={id('dealType')} name="dealType" defaultValue={filters.dealType ?? ''}>
          <option value="">{c.any}</option>
          {dealType.enumValues.map((v) => (
            <option key={v} value={v}>
              {t.common.dealTypes[v]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id={id('type')} label={c.type}>
        <Select id={id('type')} name="type" defaultValue={filters.type ?? ''}>
          <option value="">{c.any}</option>
          {propertyType.enumValues.map((v) => (
            <option key={v} value={v}>
              {t.common.propertyTypes[v]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id={id('region')} label={c.region}>
        <Select id={id('region')} name="region" defaultValue={filters.region ?? ''}>
          <option value="">{c.anyRegion}</option>
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
      </Field>
      <Field id={id('district')} label={c.district}>
        <Input id={id('district')} name="district" defaultValue={filters.district} maxLength={80} />
      </Field>
      <Range idPrefix={id('price')} label={c.price} minName="priceMin" maxName="priceMax" min={filters.priceMin} max={filters.priceMax} c={c} />
      <Range idPrefix={id('area')} label={c.area} minName="areaMin" maxName="areaMax" min={filters.areaMin} max={filters.areaMax} c={c} />
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">{c.rooms}</legend>
        <div className="flex flex-wrap gap-1.5">
          {[undefined, ...ROOM_OPTIONS].map((r) => (
            <label key={r ?? 'any'} className="cursor-pointer">
              <input type="radio" name="rooms" value={r ?? ''} defaultChecked={filters.rooms === r} className="peer sr-only" />
              <span className="inline-flex h-9 min-w-10 items-center justify-center rounded-lg border border-border px-3 text-sm peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:text-brand-700 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ring dark:peer-checked:bg-brand-900 dark:peer-checked:text-brand-100">
                {r === undefined ? c.any : r === 4 ? '4+' : r}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Range idPrefix={id('floor')} label={c.floor} minName="floorMin" maxName="floorMax" min={filters.floorMin} max={filters.floorMax} c={c} />
      <Field id={id('yearMin')} label={c.yearMin}>
        <Input id={id('yearMin')} name="yearMin" type="number" inputMode="numeric" min={1900} max={2100} defaultValue={filters.yearMin} />
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">{c.options}</legend>
        <Checkbox name="mortgage" value="1" defaultChecked={filters.mortgage} label={c.mortgage} />
        <Checkbox name="installment" value="1" defaultChecked={filters.installment} label={c.installment} />
        <Checkbox name="r2o" value="1" defaultChecked={filters.r2o} label={c.r2o} />
        <Checkbox name="has3d" value="1" defaultChecked={filters.has3d} label={c.has3d} />
      </fieldset>
      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          {c.apply}
        </Button>
        <ButtonLink href={filters.view === 'map' ? '/mulklar?view=map' : '/mulklar'} variant="outline">
          {t.common.actions.reset}
        </ButtonLink>
      </div>
    </form>
  )
}

function Range({
  idPrefix,
  label,
  minName,
  maxName,
  min,
  max,
  c,
}: {
  idPrefix: string
  label: string
  minName: string
  maxName: string
  min?: number
  max?: number
  c: Dictionary['catalog']['filters']
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <label htmlFor={`${idPrefix}-min`} className="sr-only">{`${label}: ${c.from}`}</label>
        <Input id={`${idPrefix}-min`} name={minName} type="number" inputMode="numeric" min={0} placeholder={c.from} defaultValue={min} />
        <label htmlFor={`${idPrefix}-max`} className="sr-only">{`${label}: ${c.to}`}</label>
        <Input id={`${idPrefix}-max`} name={maxName} type="number" inputMode="numeric" min={0} placeholder={c.to} defaultValue={max} />
      </div>
    </fieldset>
  )
}
