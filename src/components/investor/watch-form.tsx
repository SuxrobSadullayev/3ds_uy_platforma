'use client'

import { useActionState, useState } from 'react'
import { Field, FormError, FormSuccess, Input, Select } from '@/components/ui/form'
import { useI18n } from '@/lib/i18n/client'
import { REGIONS } from '@/lib/validation/common'
import { addWatchItem } from '@/server/investor/actions'
import { PendingButton, submitKeepingValues } from './form-utils'

export function WatchForm({ favorites, districts }: { favorites: { id: string; title: string }[]; districts: { region: string; district: string }[] }) {
  const { t } = useI18n()
  const w = t.investor.watchlist
  const [state, formAction, pending] = useActionState(addWatchItem, null)
  const [mode, setMode] = useState<'property' | 'district'>('property')
  const [regionValue, setRegion] = useState<string>(REGIONS[0])
  const fe = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form onSubmit={submitKeepingValues(formAction)} className="flex flex-col gap-4" noValidate>
      <FormError message={state && !state.ok ? state.error : null} />
      <div aria-live="polite">{state?.ok ? <FormSuccess message={w.added} /> : null}</div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{w.mode}</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {(['property', 'district'] as const).map((m) => (
            <label key={m} className="inline-flex items-center gap-2">
              <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="accent-brand-600" />
              {m === 'property' ? w.modeProperty : w.modeDistrict}
            </label>
          ))}
        </div>
      </fieldset>
      {mode === 'property' ? (
        <>
          {favorites.length > 0 ? (
            <Field id="w-favoriteId" label={w.favorite} error={fe?.favoriteId}>
              <Select id="w-favoriteId" name="favoriteId" defaultValue="">
                <option value="">{w.choose}</option>
                {favorites.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <Field id="w-propertyRef" label={w.propertyRef} error={fe?.propertyRef} hint={w.propertyRefHint}>
            <Input id="w-propertyRef" name="propertyRef" maxLength={500} aria-invalid={!!fe?.propertyRef} />
          </Field>
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="w-region" label={w.region} error={fe?.region}>
            <Select id="w-region" name="region" value={regionValue} onChange={(e) => setRegion(e.target.value)}>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="w-district" label={w.district} error={fe?.district}>
            <Input id="w-district" name="district" list="w-districts" maxLength={80} autoComplete="off" aria-invalid={!!fe?.district} />
            <datalist id="w-districts">
              {districts
                .filter((d) => d.region === regionValue)
                .map((d) => (
                  <option key={d.district} value={d.district} />
                ))}
            </datalist>
          </Field>
        </div>
      )}
      <Field id="w-threshold" label={w.threshold} error={fe?.thresholdPercent} hint={w.thresholdHint}>
        <Input id="w-threshold" name="thresholdPercent" type="number" min={1} max={50} defaultValue={5} className="max-w-32" aria-invalid={!!fe?.thresholdPercent} />
      </Field>
      <PendingButton pending={pending}>{w.add}</PendingButton>
    </form>
  )
}
