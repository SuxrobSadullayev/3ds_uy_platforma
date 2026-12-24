'use client'

import { useActionState, useState, type ComponentProps } from 'react'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import type { ActionResult, ActionState } from '@/lib/action'
import type { AuctionType } from '@/lib/auction/rules'
import { useI18n } from '@/lib/i18n/client'
import { createAuction, updateAuction } from '@/server/auctions/operator-actions'

export type AuctionFormValues = {
  id?: string
  title: string
  description: string
  lotNumber: string
  type: AuctionType
  propertyId: string
  startingPrice: string
  minIncrement: string
  depositAmount: string
  participationFee: string
  /** "YYYY-MM-DDTHH:mm" in Tashkent time */
  startsAt: string
  endsAt: string
  antiSnipingSeconds: string
}

export type PropertyOption = { id: string; title: string; region: string; district: string }

const TYPES: AuctionType[] = ['open', 'sealed', 'timed']

export function AuctionForm({ initial, properties }: { initial: AuctionFormValues; properties: PropertyOption[] }) {
  const { t } = useI18n()
  const f = t.operator.form
  // React resets uncontrolled fields after a form action; keep what was typed so errors don't wipe the form.
  const [submitted, setSubmitted] = useState<Partial<AuctionFormValues> | null>(null)
  const [state, formAction] = useActionState(async (prev: ActionState<never>, fd: FormData): Promise<ActionResult<never>> => {
    setSubmitted(Object.fromEntries([...fd.entries()].filter((e): e is [string, string] => typeof e[1] === 'string')))
    return initial.id ? updateAuction(prev, fd) : createAuction(prev, fd)
  }, null)
  const values: AuctionFormValues = { ...initial, ...submitted }
  const [type, setType] = useState<AuctionType>(initial.type)
  const fe = state && !state.ok ? state.fieldErrors : undefined
  const err = (k: keyof AuctionFormValues) => fe?.[k]
  const input = (k: keyof AuctionFormValues, props: ComponentProps<typeof Input> = {}) => (
    <Input id={k} name={k} defaultValue={values[k]} aria-invalid={!!err(k)} aria-describedby={err(k) ? `${k}-error` : `${k}-hint`} {...props} />
  )

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <FormError message={state && !state.ok ? state.error : null} />
      <div key={JSON.stringify(submitted)} className="space-y-6">

      <Card>
        <CardHeader title={f.general} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field id="title" label={f.title} error={err('title')} className="sm:col-span-2">
            {input('title', { required: true, maxLength: 200 })}
          </Field>
          <Field id="lotNumber" label={f.lotNumber} error={err('lotNumber')} hint={f.lotHint}>
            {input('lotNumber', { required: true, maxLength: 40, autoComplete: 'off' })}
          </Field>
          <Field id="type" label={f.type} error={err('type')} hint={f.typeHints[type]}>
            <Select id="type" name="type" value={type} onChange={(e) => setType(e.target.value as AuctionType)} aria-describedby="type-hint">
              {TYPES.map((v) => (
                <option key={v} value={v}>
                  {t.auction.types[v]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="propertyId" label={f.property} error={err('propertyId')} hint={f.propertyHint} className="sm:col-span-2">
            <Select id="propertyId" name="propertyId" defaultValue={values.propertyId} aria-describedby="propertyId-hint" aria-invalid={!!err('propertyId')}>
              <option value="">{f.noProperty}</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} — {p.region}, {p.district}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="description" label={f.description} error={err('description')} className="sm:col-span-2">
            <Textarea id="description" name="description" defaultValue={values.description} rows={6} required maxLength={5000} aria-invalid={!!err('description')} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={f.pricing} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field id="startingPrice" label={f.startingPrice} error={err('startingPrice')}>
            {input('startingPrice', { inputMode: 'numeric', required: true })}
          </Field>
          <Field id="minIncrement" label={f.minIncrement} error={err('minIncrement')}>
            {input('minIncrement', { inputMode: 'numeric', required: true })}
          </Field>
          <Field id="depositAmount" label={f.deposit} error={err('depositAmount')} hint={f.depositHint}>
            {input('depositAmount', { inputMode: 'numeric', required: true })}
          </Field>
          <Field id="participationFee" label={f.fee} error={err('participationFee')} hint={f.feeHint}>
            {input('participationFee', { inputMode: 'numeric' })}
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={f.timing} description={f.timeHint} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field id="startsAt" label={f.startsAt} error={err('startsAt')}>
            {input('startsAt', { type: 'datetime-local', required: true })}
          </Field>
          <Field id="endsAt" label={f.endsAt} error={err('endsAt')}>
            {input('endsAt', { type: 'datetime-local', required: true })}
          </Field>
          {type === 'open' ? (
            <Field id="antiSnipingSeconds" label={f.antiSniping} error={err('antiSnipingSeconds')} hint={f.antiSnipingHint}>
              {input('antiSnipingSeconds', { type: 'number', min: 0, max: 1800, step: 1 })}
            </Field>
          ) : (
            <input type="hidden" name="antiSnipingSeconds" value="0" />
          )}
        </CardBody>
      </Card>

      </div>
      <div className="flex justify-end">
        <SubmitButton size="lg">{initial.id ? f.submitEdit : f.submitCreate}</SubmitButton>
      </div>
    </form>
  )
}
