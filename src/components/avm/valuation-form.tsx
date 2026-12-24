'use client'

import { useActionState, useState } from 'react'
import { PendingButton, submitKeepingValues } from '@/components/investor/form-utils'
import { Card, CardBody } from '@/components/ui/card'
import { Field, FormError, Input, Select } from '@/components/ui/form'
import { useI18n } from '@/lib/i18n/client'
import { REGIONS } from '@/lib/validation/common'
import { estimatePrice } from '@/server/avm/actions'
import { ValuationResultCard } from './valuation-result'

const TYPES = ['apartment', 'house', 'office', 'shop', 'warehouse', 'under_construction', 'state'] as const

export function ValuationForm({ districts }: { districts: { region: string; district: string }[] }) {
  const { t } = useI18n()
  const [state, formAction, pending] = useActionState(estimatePrice, null)
  const [regionValue, setRegion] = useState<string>(REGIONS[0])
  const fe = state && !state.ok ? state.fieldErrors : undefined
  const opt = (label: string) => `${label} (${t.avm.form.optional})`
  const num = (name: string, label: string, props: { min?: number; step?: string; required?: boolean } = {}) => (
    <Field id={`avm-${name}`} label={label} error={fe?.[name]}>
      <Input id={`avm-${name}`} name={name} type="number" inputMode="decimal" aria-invalid={!!fe?.[name]} {...props} />
    </Field>
  )
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <Card>
        <CardBody>
          <form onSubmit={submitKeepingValues(formAction)} className="flex flex-col gap-4" noValidate>
            <FormError message={state && !state.ok ? state.error : null} />
            <Field id="avm-type" label={t.avm.form.type} error={fe?.type}>
              <Select id="avm-type" name="type" defaultValue="apartment">
                {TYPES.map((v) => (
                  <option key={v} value={v}>
                    {t.common.propertyTypes[v]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="avm-region" label={t.avm.form.region} error={fe?.region}>
              <Select id="avm-region" name="region" value={regionValue} onChange={(e) => setRegion(e.target.value)}>
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="avm-district" label={t.avm.form.district} error={fe?.district} hint={t.avm.form.districtHint}>
              <Input id="avm-district" name="district" list="avm-districts" required autoComplete="off" aria-invalid={!!fe?.district} />
              <datalist id="avm-districts">
                {districts
                  .filter((d) => d.region === regionValue)
                  .map((d) => (
                    <option key={d.district} value={d.district} />
                  ))}
              </datalist>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              {num('areaM2', t.avm.form.area, { min: 5, step: '0.1', required: true })}
              {num('rooms', t.avm.form.rooms, { min: 0, required: true })}
              {num('floor', opt(t.avm.form.floor))}
              {num('totalFloors', opt(t.avm.form.totalFloors), { min: 1 })}
              {num('yearBuilt', opt(t.avm.form.yearBuilt), { min: 1850 })}
            </div>
            <PendingButton size="lg" pending={pending}>
              {t.avm.form.submit}
            </PendingButton>
          </form>
        </CardBody>
      </Card>
      <div aria-live="polite">{state?.ok ? <ValuationResultCard result={state.data.result} comparables={state.data.comparables} /> : null}</div>
    </div>
  )
}
