'use client'

import { useActionState, useEffect, useRef } from 'react'
import { Checkbox, Field, FormError, FormSuccess, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { useI18n } from '@/lib/i18n/client'
import { saveProduct } from '@/server/bank/actions'

export type ProductValues = {
  id: string
  name: string
  annualRatePercent: number
  maxTermMonths: number
  minDownPaymentPercent: number
  maxAmount: number
  active: boolean
}

export function ProductForm({ product }: { product?: ProductValues }) {
  const { t } = useI18n()
  const p = t.bank.products
  const formRef = useRef<HTMLFormElement>(null)
  const [state, formAction] = useActionState(saveProduct, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  useEffect(() => {
    if (state?.ok && !product) formRef.current?.reset()
  }, [state, product])
  const k = product ? `p-${product.id.slice(0, 8)}` : 'p-new'
  return (
    <form ref={formRef} action={formAction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" noValidate>
      <div className="sm:col-span-2 lg:col-span-3" aria-live="polite">
        <FormError message={state && !state.ok ? state.error : null} />
        <FormSuccess message={state?.ok ? p.saved : null} />
      </div>
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <Field id={`${k}-name`} label={p.name} error={fe?.name} className="sm:col-span-2 lg:col-span-3">
        <Input id={`${k}-name`} name="name" defaultValue={product?.name} required maxLength={120} aria-invalid={!!fe?.name} />
      </Field>
      <Field id={`${k}-rate`} label={p.rate} error={fe?.annualRatePercent}>
        <Input id={`${k}-rate`} name="annualRatePercent" inputMode="decimal" defaultValue={product?.annualRatePercent} required aria-invalid={!!fe?.annualRatePercent} />
      </Field>
      <Field id={`${k}-term`} label={p.maxTerm} error={fe?.maxTermMonths}>
        <Input id={`${k}-term`} name="maxTermMonths" inputMode="numeric" defaultValue={product?.maxTermMonths} required aria-invalid={!!fe?.maxTermMonths} />
      </Field>
      <Field id={`${k}-down`} label={p.minDown} error={fe?.minDownPaymentPercent}>
        <Input id={`${k}-down`} name="minDownPaymentPercent" inputMode="numeric" defaultValue={product?.minDownPaymentPercent} required aria-invalid={!!fe?.minDownPaymentPercent} />
      </Field>
      <Field id={`${k}-max`} label={p.maxAmount} error={fe?.maxAmount}>
        <Input id={`${k}-max`} name="maxAmount" inputMode="numeric" defaultValue={product?.maxAmount} required aria-invalid={!!fe?.maxAmount} />
      </Field>
      <div className="flex items-end pb-2">
        <Checkbox name="active" defaultChecked={product?.active ?? true} label={p.active} />
      </div>
      <div className="sm:col-span-2 lg:col-span-3">
        <SubmitButton>{product ? t.common.actions.save : t.common.actions.create}</SubmitButton>
      </div>
    </form>
  )
}
