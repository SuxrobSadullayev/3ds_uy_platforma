'use client'

import { useActionState } from 'react'
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form'
import { useI18n } from '@/lib/i18n/client'
import { submitResale } from '@/server/investor/actions'
import { PendingButton, submitKeepingValues } from './form-utils'

const TYPES = ['apartment', 'house', 'office', 'shop', 'warehouse', 'under_construction'] as const

export function ResaleForm({ holdingId, defaults }: { holdingId: string; defaults: { type: string; title: string; areaM2: number; rooms: number | null; price: number | null } }) {
  const { t } = useI18n()
  const r = t.investor.resale
  const [state, formAction, pending] = useActionState(submitResale, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form onSubmit={submitKeepingValues(formAction)} className="flex flex-col gap-4" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      <input type="hidden" name="holdingId" value={holdingId} />
      <Field id="r-type" label={r.type} error={fe?.type}>
        <Select id="r-type" name="type" defaultValue={defaults.type}>
          {TYPES.map((v) => (
            <option key={v} value={v}>
              {t.common.propertyTypes[v]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="r-title" label={r.title_} error={fe?.title}>
        <Input id="r-title" name="title" defaultValue={defaults.title} maxLength={160} required aria-invalid={!!fe?.title} />
      </Field>
      <Field id="r-description" label={r.description} error={fe?.description}>
        <Textarea id="r-description" name="description" rows={6} maxLength={5000} required aria-invalid={!!fe?.description} />
      </Field>
      <Field id="r-address" label={r.address} error={fe?.address}>
        <Input id="r-address" name="address" maxLength={300} required aria-invalid={!!fe?.address} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="r-areaM2" label={r.area} error={fe?.areaM2}>
          <Input id="r-areaM2" name="areaM2" type="number" min={5} step="0.1" defaultValue={defaults.areaM2} required aria-invalid={!!fe?.areaM2} />
        </Field>
        <Field id="r-rooms" label={r.rooms} error={fe?.rooms}>
          <Input id="r-rooms" name="rooms" type="number" min={0} defaultValue={defaults.rooms ?? undefined} required aria-invalid={!!fe?.rooms} />
        </Field>
        <Field id="r-price" label={r.price} error={fe?.price}>
          <Input id="r-price" name="price" inputMode="numeric" defaultValue={defaults.price ?? undefined} required aria-invalid={!!fe?.price} />
        </Field>
      </div>
      <PendingButton size="lg" pending={pending}>
        {r.submit}
      </PendingButton>
    </form>
  )
}
