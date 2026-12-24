'use client'

import { useState } from 'react'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, Input } from '@/components/ui/form'
import { formatMoney } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { buildR2oSchedule, R2O_DEFAULT_EQUITY_PERCENT, R2O_MAX_TERM_MONTHS } from '@/lib/r2o/schedule'

const toInt = (v: string) => {
  const n = Number(v.replace(/[\s,]/g, ''))
  return Number.isInteger(n) ? n : Number.NaN
}

export function R2oCalculator() {
  const { t, locale } = useI18n()
  const c = t.r2o.calc
  const [price, setPrice] = useState('900000000')
  const [monthly, setMonthly] = useState('7000000')
  const [equity, setEquity] = useState(String(R2O_DEFAULT_EQUITY_PERCENT))
  const [term, setTerm] = useState('36')
  let result: { totalPaid: number; equity: number; buyout: number } | null = null
  try {
    const n = toInt(term)
    if (n > R2O_MAX_TERM_MONTHS) throw new RangeError('term')
    const s = buildR2oSchedule({ lockedPrice: toInt(price), monthlyPayment: toInt(monthly), equityPercent: toInt(equity), termMonths: n, startDate: '2026-01-01' })
    result = { totalPaid: toInt(monthly) * n, equity: s.totalEquity, buyout: s.finalBuyoutPrice }
  } catch {
    result = null
  }
  return (
    <Card>
      <CardHeader title={c.title} />
      <CardBody className="grid gap-6 md:grid-cols-2">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="rc-price" label={c.price}>
            <Input id="rc-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field id="rc-monthly" label={c.monthly}>
            <Input id="rc-monthly" inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
          </Field>
          <Field id="rc-equity" label={c.equity}>
            <Input id="rc-equity" inputMode="numeric" value={equity} onChange={(e) => setEquity(e.target.value)} />
          </Field>
          <Field id="rc-term" label={c.term}>
            <Input id="rc-term" inputMode="numeric" value={term} onChange={(e) => setTerm(e.target.value)} />
          </Field>
        </div>
        <div aria-live="polite" className="rounded-lg bg-surface-2 p-4">
          {result ? (
            <dl className="flex flex-col gap-3">
              <div>
                <dt className="text-sm text-muted">{c.buyout}</dt>
                <dd className="text-2xl font-bold tabular-nums">{formatMoney(result.buyout, locale)}</dd>
              </div>
              <div className="flex justify-between text-sm">
                <dt className="text-muted">{c.totalPaid}</dt>
                <dd className="font-medium">{formatMoney(result.totalPaid, locale)}</dd>
              </div>
              <div className="flex justify-between text-sm">
                <dt className="text-muted">{c.equityTotal}</dt>
                <dd className="font-medium">{formatMoney(result.equity, locale)}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-danger">{c.invalid}</p>
          )}
        </div>
      </CardBody>
    </Card>
  )
}
