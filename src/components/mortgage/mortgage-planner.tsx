'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, FormError, FormSuccess, Input } from '@/components/ui/form'
import { SubmitButton } from '@/components/ui/submit-button'
import { Table, Td, Th } from '@/components/ui/table'
import { fmt, formatMoney, formatNumber } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { amortizationSchedule, dti, monthlyPayment, yearlySummary } from '@/lib/mortgage/calc'
import { checkApplication } from '@/lib/mortgage/rules'
import { applyMortgage } from '@/server/mortgage/actions'

export type PlannerProduct = {
  id: string
  name: string
  bankName: string
  annualRatePercent: number
  maxTermMonths: number
  minDownPaymentPercent: number
  maxAmount: number
}

const toInt = (v: string): number => {
  const n = Number(v.replace(/[\s,]/g, ''))
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : Number.NaN
}

/** Calculator, bank comparison and application form in one: the calculator inputs are the application fields. */
export function MortgagePlanner({
  products,
  property,
  loggedIn,
  defaultProductId,
}: {
  products: PlannerProduct[]
  property: { id: string; title: string; price: number } | null
  loggedIn: boolean
  defaultProductId?: string
}) {
  const { t, locale } = useI18n()
  const m = t.bank.mortgage
  const initialPrice = property?.price ?? 800_000_000
  const [price, setPrice] = useState(String(initialPrice))
  const [down, setDown] = useState(String(Math.round(initialPrice * 0.3)))
  const [term, setTerm] = useState('180')
  const [manualRate, setManualRate] = useState('18')
  const [income, setIncome] = useState('')
  const [productId, setProductId] = useState(products.some((p) => p.id === defaultProductId) ? defaultProductId : undefined)
  const [state, formAction] = useActionState(applyMortgage, null)
  const fe = state && !state.ok ? state.fieldErrors : undefined

  const selected = products.find((p) => p.id === productId)
  const p = property ? property.price : toInt(price)
  const d = toInt(down)
  const n = toInt(term)
  const rate = selected ? selected.annualRatePercent : Number(manualRate.replace(',', '.'))
  const inc = toInt(income)
  const loan = p - d
  const valid = p > 0 && d >= 0 && loan > 0 && Number.isInteger(n) && n >= 1 && n <= 600 && rate >= 0 && rate <= 100

  const schedule = valid ? amortizationSchedule(loan, rate, n) : null
  const result = schedule
    ? { monthly: monthlyPayment(loan, rate, n), interest: schedule.reduce((s, r) => s + r.interest, 0), years: yearlySummary(schedule) }
    : null
  const ratio = result && inc > 0 ? dti(result.monthly, inc) : null

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      {property ? <input type="hidden" name="propertyId" value={property.id} /> : null}
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card>
          <CardHeader title={m.title} />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            {property ? (
              <div className="rounded-lg bg-surface-2 p-3 text-sm sm:col-span-2">
                <span className="text-muted">{m.propertyLabel}: </span>
                <Link href={`/mulklar/${property.id}`} className="font-medium hover:underline">
                  {property.title}
                </Link>
                <p className="mt-1">{fmt(m.propertyPriceFixed, { price: formatMoney(property.price, locale) })}</p>
              </div>
            ) : (
              <Field id="mp-price" label={m.price} error={fe?.propertyPrice}>
                <Input id="mp-price" name="propertyPrice" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={!!fe?.propertyPrice} />
              </Field>
            )}
            <Field id="mp-down" label={m.downPayment} error={fe?.downPayment}>
              <Input id="mp-down" name="downPayment" inputMode="numeric" value={down} onChange={(e) => setDown(e.target.value)} aria-invalid={!!fe?.downPayment} />
            </Field>
            <Field id="mp-term" label={m.term} error={fe?.termMonths}>
              <Input id="mp-term" name="termMonths" inputMode="numeric" value={term} onChange={(e) => setTerm(e.target.value)} aria-invalid={!!fe?.termMonths} />
            </Field>
            <Field id="mp-rate" label={m.rate} hint={selected ? `${selected.bankName} — ${selected.name}` : undefined}>
              <Input id="mp-rate" inputMode="decimal" value={selected ? String(selected.annualRatePercent) : manualRate} readOnly={!!selected} onChange={(e) => setManualRate(e.target.value)} />
            </Field>
            <Field id="mp-income" label={m.income} error={fe?.monthlyIncome} hint={m.dtiHint}>
              <Input id="mp-income" name="monthlyIncome" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value)} aria-invalid={!!fe?.monthlyIncome} />
            </Field>
          </CardBody>
        </Card>
        <Card className="h-fit">
          <CardBody aria-live="polite">
            {result ? (
              <dl className="flex flex-col gap-3">
                <div>
                  <dt className="text-sm text-muted">{m.monthly}</dt>
                  <dd className="text-3xl font-bold tabular-nums">{formatMoney(result.monthly, locale)}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-muted">{m.loan}</dt>
                  <dd className="font-medium">{formatMoney(loan, locale)}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-muted">{m.totalInterest}</dt>
                  <dd className="font-medium">{formatMoney(result.interest, locale)}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-muted">{m.totalPaid}</dt>
                  <dd className="font-medium">{formatMoney(loan + result.interest + d, locale)}</dd>
                </div>
                {ratio !== null ? (
                  <div className="flex justify-between text-sm">
                    <dt className="text-muted">{m.dti}</dt>
                    <dd className={ratio > 0.5 ? 'font-medium text-danger' : 'font-medium'}>{formatNumber(ratio * 100, 1)}%</dd>
                  </div>
                ) : null}
              </dl>
            ) : (
              <p className="text-sm text-danger">{m.invalid}</p>
            )}
          </CardBody>
        </Card>
      </div>

      {result ? (
        <details className="rounded-card border border-border bg-surface">
          <summary className="cursor-pointer px-5 py-4 font-medium">{m.schedule}</summary>
          <Table>
            <thead>
              <tr>
                <Th>{m.year}</Th>
                <Th className="text-right">{m.paid}</Th>
                <Th className="text-right">{m.interest}</Th>
                <Th className="text-right">{m.principal}</Th>
                <Th className="text-right">{m.balance}</Th>
              </tr>
            </thead>
            <tbody>
              {result.years.map((y) => (
                <tr key={y.year}>
                  <Td className="tabular-nums">{y.year}</Td>
                  <Td className="text-right whitespace-nowrap">{formatMoney(y.paid, locale)}</Td>
                  <Td className="text-right whitespace-nowrap">{formatMoney(y.interest, locale)}</Td>
                  <Td className="text-right whitespace-nowrap">{formatMoney(y.principal, locale)}</Td>
                  <Td className="text-right whitespace-nowrap">{formatMoney(y.balance, locale)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </details>
      ) : null}

      <Card>
        <CardHeader title={m.compare} description={m.compareHint} />
        <CardBody className="p-0">
          {products.length === 0 ? (
            <p className="p-5 text-sm text-muted">{m.noProducts}</p>
          ) : (
            <fieldset>
              <legend className="sr-only">{m.productLabel}</legend>
              <Table>
                <thead>
                  <tr>
                    <Th>
                      <span className="sr-only">{m.choose}</span>
                    </Th>
                    <Th>{m.bank}</Th>
                    <Th className="text-right">{m.rate}</Th>
                    <Th className="hidden text-right md:table-cell">{m.maxTerm}</Th>
                    <Th className="hidden text-right md:table-cell">{m.minDown}</Th>
                    <Th className="hidden text-right lg:table-cell">{m.maxAmount}</Th>
                    <Th className="text-right">{m.monthly}</Th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((prod) => {
                    const months = Number.isInteger(n) && n > 0 ? Math.min(n, prod.maxTermMonths) : prod.maxTermMonths
                    const eligible = valid && checkApplication(prod, { propertyPrice: p, downPayment: d, termMonths: n, monthlyIncome: 1 }) === null
                    const pay = valid ? monthlyPayment(loan, prod.annualRatePercent, months) : null
                    const rid = `prod-${prod.id}`
                    return (
                      <tr key={prod.id} className={productId === prod.id ? 'bg-brand-50 dark:bg-brand-900/40' : undefined}>
                        <Td>
                          <input
                            id={rid}
                            type="radio"
                            name="productId"
                            value={prod.id}
                            checked={productId === prod.id}
                            onChange={() => setProductId(prod.id)}
                            className="size-4 accent-brand-600"
                          />
                        </Td>
                        <Td>
                          <label htmlFor={rid} className="cursor-pointer">
                            <span className="font-medium">{prod.bankName}</span>
                            <span className="block text-xs text-muted">{prod.name}</span>
                          </label>
                        </Td>
                        <Td className="text-right tabular-nums">{formatNumber(prod.annualRatePercent, 2)}%</Td>
                        <Td className="hidden text-right whitespace-nowrap md:table-cell">{fmt(t.bank.apps.months, { n: prod.maxTermMonths })}</Td>
                        <Td className="hidden text-right md:table-cell">{prod.minDownPaymentPercent}%</Td>
                        <Td className="hidden text-right whitespace-nowrap lg:table-cell">{formatMoney(prod.maxAmount, locale)}</Td>
                        <Td className="text-right whitespace-nowrap">
                          {pay !== null ? <span className="font-medium">{formatMoney(pay, locale)}</span> : '—'}
                          {months !== n && Number.isInteger(n) ? <span className="block text-xs text-muted">{fmt(m.termClamped, { n: months })}</span> : null}
                          {valid && !eligible ? <span className="block text-xs text-danger">{m.notEligible}</span> : null}
                        </Td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            </fieldset>
          )}
        </CardBody>
      </Card>

      {products.length > 0 ? (
        <Card>
          <CardHeader title={m.applyTitle} description={m.applyText} />
          <CardBody className="flex flex-col gap-3" aria-live="polite">
            <FormError message={state && !state.ok ? (fe?.productId ? `${state.error}: ${m.productLabel}` : state.error) : null} />
            {state?.ok ? (
              <>
                <FormSuccess message={m.submitted} />
                <Link href="/ipoteka/arizalar" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-200">
                  {m.myApps}
                </Link>
              </>
            ) : null}
            {loggedIn ? (
              <div>
                <SubmitButton disabled={!selected}>{m.submit}</SubmitButton>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-muted">{m.loginToApply}</p>
                <ButtonLink href={`/kirish?next=${encodeURIComponent(property ? `/ipoteka?propertyId=${property.id}` : '/ipoteka')}`} size="sm">
                  {m.login}
                </ButtonLink>
              </div>
            )}
          </CardBody>
        </Card>
      ) : null}
    </form>
  )
}
