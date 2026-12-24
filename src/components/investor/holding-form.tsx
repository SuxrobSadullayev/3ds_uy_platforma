'use client'

import { useActionState, useState } from 'react'
import { Field, FormError, Input, Select } from '@/components/ui/form'
import { useI18n } from '@/lib/i18n/client'
import { REGIONS } from '@/lib/validation/common'
import { saveHolding } from '@/server/investor/actions'
import { PendingButton, submitKeepingValues } from './form-utils'

const TYPES = ['apartment', 'house', 'office', 'shop', 'warehouse', 'under_construction', 'state'] as const

export type HoldingDefaults = {
  id?: string
  propertyId?: string | null
  title?: string
  type?: string
  region?: string
  district?: string
  areaM2?: number
  rooms?: number
  floor?: number | null
  totalFloors?: number | null
  yearBuilt?: number | null
  purchasePrice?: number
  purchaseDate?: string
  expenses?: number
  sharePercent?: number
}

export function HoldingForm({ defaults = {}, purchased }: { defaults?: HoldingDefaults; purchased: { id: string; title: string }[] }) {
  const { t } = useI18n()
  const f = t.investor.holdingForm
  const [state, formAction, pending] = useActionState(saveHolding, null)
  const [linked, setLinked] = useState(!!defaults.propertyId)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  const opt = (label: string) => `${label} (${f.optional})`
  const text = (name: keyof HoldingDefaults, label: string, props: Record<string, string | number | boolean> = {}) => (
    <Field id={`h-${name}`} label={label} error={fe?.[name]}>
      <Input id={`h-${name}`} name={name} defaultValue={defaults[name] == null ? undefined : String(defaults[name])} aria-invalid={!!fe?.[name]} {...props} />
    </Field>
  )
  return (
    <form onSubmit={submitKeepingValues(formAction)} className="flex flex-col gap-4" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      {defaults.id ? <input type="hidden" name="id" value={defaults.id} /> : null}
      {purchased.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{f.source}</legend>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex items-center gap-2">
              <input type="radio" name="_source" checked={!linked} onChange={() => setLinked(false)} className="accent-brand-600" />
              {f.sourceManual}
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="radio" name="_source" checked={linked} onChange={() => setLinked(true)} className="accent-brand-600" />
              {f.sourcePlatform}
            </label>
          </div>
          <p className="text-xs text-muted">{f.sourceHint}</p>
        </fieldset>
      ) : null}
      {linked ? (
        <Field id="h-propertyId" label={f.property} error={fe?.propertyId}>
          <Select id="h-propertyId" name="propertyId" defaultValue={defaults.propertyId ?? purchased[0]?.id}>
            {purchased.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">{text('title', f.title, { required: true, maxLength: 160 })}</div>
          <Field id="h-type" label={f.type} error={fe?.type}>
            <Select id="h-type" name="type" defaultValue={defaults.type ?? 'apartment'}>
              {TYPES.map((v) => (
                <option key={v} value={v}>
                  {t.common.propertyTypes[v]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="h-region" label={f.region} error={fe?.region}>
            <Select id="h-region" name="region" defaultValue={defaults.region ?? REGIONS[0]}>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </Field>
          {text('district', f.district, { required: true, maxLength: 80 })}
          {text('areaM2', f.area, { type: 'number', min: 5, step: '0.1', required: true })}
          {text('rooms', f.rooms, { type: 'number', min: 0, required: true })}
          {text('floor', opt(f.floor), { type: 'number' })}
          {text('totalFloors', opt(f.totalFloors), { type: 'number', min: 1 })}
          {text('yearBuilt', opt(f.yearBuilt), { type: 'number', min: 1850 })}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {text('purchasePrice', f.purchasePrice, { inputMode: 'numeric', required: true })}
        {text('purchaseDate', f.purchaseDate, { type: 'date', required: true })}
        <Field id="h-expenses" label={opt(f.expenses)} error={fe?.expenses} hint={f.expensesHint}>
          <Input id="h-expenses" name="expenses" inputMode="numeric" defaultValue={defaults.expenses ?? undefined} aria-invalid={!!fe?.expenses} />
        </Field>
        <Field id="h-sharePercent" label={f.share} error={fe?.sharePercent} hint={f.shareHint}>
          <Input id="h-sharePercent" name="sharePercent" type="number" min={0.01} max={100} step="0.01" defaultValue={defaults.sharePercent ?? 100} aria-invalid={!!fe?.sharePercent} />
        </Field>
      </div>
      <PendingButton size="lg" pending={pending}>
        {f.save}
      </PendingButton>
    </form>
  )
}
