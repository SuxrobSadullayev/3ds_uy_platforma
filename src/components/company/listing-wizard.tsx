'use client'

import { Check, ChevronLeft, ChevronRight, Save, Send } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type ComponentProps, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, FormError, FormSuccess, Input, Select, Textarea } from '@/components/ui/form'
import { cn } from '@/lib/cn'
import {
  DEAL_TYPES,
  fieldErrorsOf,
  listingSchema,
  PROPERTY_TYPES,
  STEP_FIELDS,
  stepOfField,
  visibleSteps,
  type ListingField,
  type ListingFormValues,
  type ListingInput,
  type WizardStep,
} from '@/lib/company/listing-schema'
import type { MediaItem } from '@/lib/company/media'
import { fmt, formatMoney } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { REGIONS } from '@/lib/validation/common'
import { saveListing, submitListing } from '@/server/company/actions'
import { LocationPicker } from './location-picker'
import { MediaManager } from './media-manager'

type Status = 'draft' | 'pending' | 'active' | 'rejected' | 'sold' | 'archived'

/** Values actually sent: sections that are switched off are cleared so stale input cannot block saving. */
function effectiveValues(v: ListingFormValues): ListingFormValues {
  const out = { ...v }
  if (v.type !== 'under_construction') Object.assign(out, { constructionStage: '', constructionPercent: '', constructionCameraUrl: '' })
  if (!v.r2oEnabled) Object.assign(out, { r2oMonthlyPayment: '', r2oMinMonths: '', r2oPriceLockUntil: '', r2oBuybackTerms: '' })
  if (v.dealType === 'rent') out.mortgageAvailable = false
  return out
}

function todayTashkent(): string {
  return new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10)
}

export function ListingWizard({
  propertyId,
  status,
  moderationNote,
  initialValues,
  media,
  initialStep,
  canWrite,
  justSaved,
}: {
  propertyId?: string
  status?: Status
  moderationNote?: string | null
  initialValues: ListingFormValues
  media: MediaItem[]
  initialStep?: WizardStep
  canWrite: boolean
  justSaved?: boolean
}) {
  const { t, locale } = useI18n()
  const w = t.company.wizard
  const f = w.f
  const router = useRouter()
  const [values, setValues] = useState<ListingFormValues>(initialValues)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(justSaved ? { ok: true, text: w.saved } : null)
  const [pending, start] = useTransition()
  const steps = visibleSteps(values.type)
  const [step, setStep] = useState<WizardStep>(initialStep && steps.includes(initialStep) ? initialStep : 'basics')
  const current = steps.includes(step) ? step : 'basics'
  const index = steps.indexOf(current)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const mounted = useRef(false)

  useEffect(() => {
    if (mounted.current) headingRef.current?.focus()
    mounted.current = true
  }, [current])

  const set = <K extends ListingField>(k: K, v: ListingFormValues[K]) => setValues((s) => ({ ...s, [k]: v }))
  const err = (k: ListingField): string | undefined => {
    const code = errors[k]
    if (!code) return undefined
    return (t.company.errors as Record<string, string>)[code] ?? t.company.errors.invalid
  }

  const goTo = (s: WizardStep) => {
    setStep(s)
    setNotice((n) => (n?.ok ? null : n))
  }

  const validate = (): Record<string, string> => {
    const parsed = listingSchema.safeParse(effectiveValues(values))
    return parsed.success ? {} : fieldErrorsOf(parsed.error)
  }

  const next = () => {
    const fe = validate()
    const mine = Object.fromEntries(Object.entries(fe).filter(([k]) => (STEP_FIELDS[current] as readonly string[]).includes(k)))
    setErrors(mine)
    if (Object.keys(mine).length > 0) {
      setNotice({ ok: false, text: fmt(w.fixErrors, { steps: w.steps[current] }) })
      return
    }
    setNotice(null)
    const nextStep = steps[index + 1]
    if (nextStep) goTo(nextStep)
  }

  /** Saves the whole listing in one action call. Returns the id, or null when it did not save. */
  const save = async (thenStep?: WizardStep): Promise<string | null> => {
    const fe = validate()
    if (Object.keys(fe).length > 0) {
      setErrors(fe)
      const bad = steps.filter((s) => STEP_FIELDS[s].some((k) => fe[k]))
      setNotice({ ok: false, text: fmt(w.fixErrors, { steps: bad.map((s) => w.steps[s]).join(', ') }) })
      if (bad[0] && !bad.includes(current)) goTo(bad[0])
      return null
    }
    const res = await saveListing({ id: propertyId, data: effectiveValues(values) as ListingInput })
    if (!res.ok) {
      const serverErrors = Object.fromEntries(Object.entries(res.fieldErrors ?? {}).map(([k, v]) => [k.replace(/^data\./, ''), v]))
      setErrors(serverErrors)
      const firstBad = Object.keys(serverErrors).map(stepOfField).find(Boolean)
      if (firstBad && firstBad !== current) goTo(firstBad)
      setNotice({ ok: false, text: res.error })
      return null
    }
    setErrors({})
    if (!propertyId) {
      router.replace(`/kompaniya/elonlar/${res.data.id}?step=${thenStep ?? current}&saved=1`)
    } else {
      setNotice({ ok: true, text: res.data.sentToModeration ? w.savedToModeration : w.saved })
      if (thenStep) goTo(thenStep)
      router.refresh()
    }
    return res.data.id
  }

  const submit = () =>
    start(async () => {
      const id = await save()
      if (!id) return
      const res = await submitListing({ id })
      if (!res.ok) return setNotice({ ok: false, text: res.error })
      setNotice({ ok: true, text: w.submitted })
      router.push('/kompaniya/elonlar?status=pending')
    })

  const canSubmit = canWrite && (!status || status === 'draft' || status === 'rejected' || status === 'archived')
  const isRent = values.dealType === 'rent'

  const text = (k: ListingField, label: ReactNode, props: ComponentProps<typeof Input> = {}, hint?: ReactNode) => (
    <Field id={k} label={label} error={err(k)} hint={hint}>
      <Input
        id={k}
        name={k}
        value={values[k] as string}
        onChange={(e) => set(k, e.target.value as never)}
        aria-invalid={!!err(k)}
        aria-describedby={err(k) ? `${k}-error` : hint ? `${k}-hint` : undefined}
        {...props}
      />
    </Field>
  )

  const yesNo = (b: boolean) => (b ? w.yes : w.no)
  const show = (v: string, suffix = '') => (v ? `${v}${suffix}` : w.notSet)

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (current !== 'review') next()
      }}
      className="flex flex-col gap-6"
    >
      <nav aria-label={w.stepsLabel}>
        <ol className="flex gap-1 overflow-x-auto pb-1">
          {steps.map((s, i) => {
            const hasError = STEP_FIELDS[s].some((k) => errors[k])
            return (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => goTo(s)}
                  aria-current={s === current ? 'step' : undefined}
                  className={cn(
                    'flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap',
                    s === current ? 'border-brand-600 bg-brand-600 text-white' : 'border-border bg-surface hover:bg-surface-2',
                    hasError && s !== current && 'border-danger text-danger',
                  )}
                >
                  <span className="tabular-nums">{i + 1}.</span> {w.steps[s]}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      {status === 'active' ? <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm">{w.activeEditWarning}</p> : null}
      {status === 'rejected' && moderationNote ? <FormError message={fmt(w.rejectedNote, { note: moderationNote })} /> : null}

      <section aria-labelledby="wizard-step-title" className="rounded-card border border-border bg-surface p-5">
        <h2 id="wizard-step-title" ref={headingRef} tabIndex={-1} className="mb-4 text-lg font-semibold outline-none">
          {w.steps[current]} <span className="ml-2 text-sm font-normal text-muted">{fmt(w.stepOf, { n: index + 1, total: steps.length })}</span>
        </h2>

        {current === 'basics' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="type" label={f.type} error={err('type')}>
              <Select id="type" value={values.type} onChange={(e) => set('type', e.target.value)} aria-invalid={!!err('type')}>
                {PROPERTY_TYPES.map((p) => (
                  <option key={p} value={p}>
                    {t.common.propertyTypes[p]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="dealType" label={f.dealType} error={err('dealType')}>
              <Select id="dealType" value={values.dealType} onChange={(e) => set('dealType', e.target.value)}>
                {DEAL_TYPES.map((d) => (
                  <option key={d} value={d}>
                    {t.common.dealTypes[d]}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="sm:col-span-2">{text('title', f.title, { maxLength: 150 }, f.titleHint)}</div>
            <Field id="description" label={f.description} error={err('description')} hint={f.descriptionHint} className="sm:col-span-2">
              <Textarea
                id="description"
                rows={7}
                maxLength={5000}
                value={values.description}
                onChange={(e) => set('description', e.target.value)}
                aria-invalid={!!err('description')}
                aria-describedby={err('description') ? 'description-error' : 'description-hint'}
              />
            </Field>
          </div>
        ) : null}

        {current === 'location' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="region" label={f.region} error={err('region')}>
              <Select id="region" value={values.region} onChange={(e) => set('region', e.target.value)} aria-invalid={!!err('region')}>
                <option value="">{w.selectPlaceholder}</option>
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </Field>
            {text('district', f.district, { maxLength: 100 })}
            <div className="sm:col-span-2">{text('address', f.address, { maxLength: 300, autoComplete: 'street-address' })}</div>
            <fieldset className="flex flex-col gap-3 sm:col-span-2">
              <legend className="mb-1 text-sm font-medium">{f.location}</legend>
              <p className="text-xs text-muted">{f.mapHint}</p>
              <LocationPicker
                lat={values.lat}
                lng={values.lng}
                onPick={(la, ln) => setValues((s) => ({ ...s, lat: String(la), lng: String(ln) }))}
              />
              <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                {text('lat', f.lat, { type: 'number', step: 'any', inputMode: 'decimal' })}
                {text('lng', f.lng, { type: 'number', step: 'any', inputMode: 'decimal' })}
                <Button variant="outline" onClick={() => setValues((s) => ({ ...s, lat: '', lng: '' }))} disabled={!values.lat && !values.lng}>
                  {f.clearPin}
                </Button>
              </div>
            </fieldset>
          </div>
        ) : null}

        {current === 'parameters' ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {text('areaM2', f.areaM2, { type: 'number', min: 5, max: 100000, step: 'any', inputMode: 'decimal' })}
            {text('rooms', f.rooms, { type: 'number', min: 0, max: 50, inputMode: 'numeric' })}
            {text('yearBuilt', f.yearBuilt, { type: 'number', min: 1900, inputMode: 'numeric' })}
            {text('floor', f.floor, { type: 'number', min: -5, max: 200, inputMode: 'numeric' })}
            {text('totalFloors', f.totalFloors, { type: 'number', min: 1, max: 200, inputMode: 'numeric' })}
            {text('cadastralNumber', f.cadastralNumber, { maxLength: 40 }, f.cadastralHint)}
          </div>
        ) : null}

        {current === 'pricing' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {text('price', isRent ? f.priceRent : f.price, { inputMode: 'numeric' }, values.price && Number.isFinite(Number(values.price.replace(/\s/g, ''))) ? formatMoney(Number(values.price.replace(/\s/g, '')), locale) : undefined)}
            {text('installmentMonths', f.installmentMonths, { type: 'number', min: 1, max: 360, inputMode: 'numeric' }, f.installmentHint)}
            {text('discountPercent', f.discountPercent, { type: 'number', min: 1, max: 90, inputMode: 'numeric' })}
            {text('discountUntil', f.discountUntil, { type: 'date', min: todayTashkent() })}
            {!isRent ? (
              <div className="sm:col-span-2">
                <Checkbox label={f.mortgageAvailable} checked={values.mortgageAvailable} onChange={(e) => set('mortgageAvailable', e.target.checked)} />
                {err('mortgageAvailable') ? <p className="mt-1 text-sm text-danger">{err('mortgageAvailable')}</p> : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {current === 'construction' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <p className="text-sm text-muted sm:col-span-2">{f.constructionIntro}</p>
            {text('constructionStage', f.constructionStage, { maxLength: 100 }, f.constructionStageHint)}
            {text('constructionPercent', f.constructionPercent, { type: 'number', min: 0, max: 100, inputMode: 'numeric' })}
            <div className="sm:col-span-2">{text('constructionCameraUrl', f.constructionCameraUrl, { type: 'url', placeholder: 'https://' }, f.cameraHint)}</div>
          </div>
        ) : null}

        {current === 'r2o' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <p className="text-sm text-muted sm:col-span-2">{f.r2oIntro}</p>
            <div className="sm:col-span-2">
              <Checkbox label={f.r2oEnabled} checked={values.r2oEnabled} onChange={(e) => set('r2oEnabled', e.target.checked)} disabled={isRent} />
              {err('r2oEnabled') ? <p className="mt-1 text-sm text-danger">{err('r2oEnabled')}</p> : null}
            </div>
            {values.r2oEnabled ? (
              <>
                {text('r2oMonthlyPayment', f.r2oMonthlyPayment, { inputMode: 'numeric' })}
                {text('r2oMinMonths', f.r2oMinMonths, { type: 'number', min: 6, max: 360, inputMode: 'numeric' })}
                {text('r2oPriceLockUntil', f.r2oPriceLockUntil, { type: 'date', min: todayTashkent() })}
                <Field id="r2oBuybackTerms" label={f.r2oBuybackTerms} error={err('r2oBuybackTerms')} hint={f.r2oBuybackHint} className="sm:col-span-2">
                  <Textarea
                    id="r2oBuybackTerms"
                    rows={4}
                    maxLength={3000}
                    value={values.r2oBuybackTerms}
                    onChange={(e) => set('r2oBuybackTerms', e.target.value)}
                    aria-invalid={!!err('r2oBuybackTerms')}
                    aria-describedby={err('r2oBuybackTerms') ? 'r2oBuybackTerms-error' : 'r2oBuybackTerms-hint'}
                  />
                </Field>
              </>
            ) : null}
          </div>
        ) : null}

        {current === 'media' ? (
          <div className="flex flex-col gap-6">
            <p className="text-sm text-muted">{t.company.media.intro}</p>
            {text('tour360Url', f.tour360Url, { type: 'url', placeholder: 'https://my.matterport.com/show/?m=…' }, f.tour360Hint)}
            {propertyId ? (
              <MediaManager propertyId={propertyId} initial={media} />
            ) : (
              <div className="flex flex-col items-start gap-3 rounded-card border border-dashed border-border p-5">
                <p className="text-sm">{w.saveFirst}</p>
                <Button disabled={pending || !canWrite} onClick={() => start(async () => void (await save('media')))}>
                  <Save aria-hidden />
                  {w.saveFirstButton}
                </Button>
              </div>
            )}
          </div>
        ) : null}

        {current === 'review' ? (
          <div className="flex flex-col gap-4">
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              {(
                [
                  [f.type, t.common.propertyTypes[values.type as (typeof PROPERTY_TYPES)[number]] ?? values.type],
                  [f.dealType, t.common.dealTypes[values.dealType as (typeof DEAL_TYPES)[number]] ?? values.dealType],
                  [f.title, show(values.title)],
                  [f.region, [values.region, values.district, values.address].filter(Boolean).join(', ') || w.notSet],
                  [f.areaM2, show(values.areaM2, ` ${t.common.units.m2}`)],
                  [f.rooms, show(values.rooms)],
                  [f.floor, values.floor ? `${values.floor}${values.totalFloors ? ` / ${values.totalFloors}` : ''}` : w.notSet],
                  [f.yearBuilt, show(values.yearBuilt)],
                  [isRent ? f.priceRent : f.price, values.price ? formatMoney(Number(values.price.replace(/\s/g, '')) || 0, locale) : w.notSet],
                  [f.mortgageAvailable, yesNo(values.mortgageAvailable)],
                  [f.installmentMonths, show(values.installmentMonths)],
                  [f.discountPercent, values.discountPercent ? `${values.discountPercent}% · ${values.discountUntil}` : w.notSet],
                  [f.r2oEnabled, yesNo(values.r2oEnabled)],
                  [t.company.media.title, fmt(w.mediaCount, { n: media.length })],
                ] as const
              ).map(([k, v]) => (
                <div key={String(k)} className="flex flex-col border-b border-border pb-2">
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-medium break-words">{v}</dd>
                </div>
              ))}
            </dl>
            {propertyId && !media.some((m) => m.kind === 'image') ? <p className="text-sm text-warning">{w.noMediaWarning}</p> : null}
            {status ? (
              <p className="text-sm">
                {w.currentStatus}: <strong>{t.common.status[status]}</strong>
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <div aria-live="polite">
        {notice ? notice.ok ? <FormSuccess message={notice.text} /> : <FormError message={notice.text} /> : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" disabled={index === 0} onClick={() => steps[index - 1] && goTo(steps[index - 1] as WizardStep)}>
          <ChevronLeft aria-hidden />
          {w.back}
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={pending || !canWrite} aria-busy={pending} onClick={() => start(async () => void (await save()))}>
            <Save aria-hidden />
            {w.saveDraft}
          </Button>
          {current !== 'review' ? (
            <Button type="submit">
              {w.next}
              <ChevronRight aria-hidden />
            </Button>
          ) : canSubmit ? (
            <Button variant="accent" disabled={pending} aria-busy={pending} onClick={submit}>
              <Send aria-hidden />
              {w.submit}
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1 text-sm text-muted">
              <Check className="size-4" aria-hidden />
              {status ? t.common.status[status] : null}
            </span>
          )}
        </div>
      </div>
    </form>
  )
}
