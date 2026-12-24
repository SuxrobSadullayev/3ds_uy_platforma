'use client'

import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardBody, CardHeader, Stat } from '@/components/ui/card'
import { Checkbox, Field, FormError, Input } from '@/components/ui/form'
import { Table, Td, Th } from '@/components/ui/table'
import { calculateRoi, type RoiInput } from '@/lib/investor/roi'
import { fmt, formatMoney, formatMoneyShort, formatNumber } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

const DEFAULTS = {
  purchasePrice: '900000000',
  closingCosts: '15000000',
  renovation: '60000000',
  monthlyRent: '7000000',
  vacancyPercent: '8',
  annualOperatingCosts: '6000000',
  holdingYears: '10',
  appreciationPercent: '6',
  sellingCostPercent: '2',
  downPaymentPercent: '30',
  annualRatePercent: '18',
  termYears: '15',
}
type Key = keyof typeof DEFAULTS

const LIMITS: Record<Key, [number, number]> = {
  purchasePrice: [1, 1e13],
  closingCosts: [0, 1e13],
  renovation: [0, 1e13],
  monthlyRent: [0, 1e12],
  vacancyPercent: [0, 100],
  annualOperatingCosts: [0, 1e13],
  holdingYears: [1, 50],
  appreciationPercent: [-50, 100],
  sellingCostPercent: [0, 50],
  downPaymentPercent: [0, 100],
  annualRatePercent: [0, 100],
  termYears: [1, 40],
}

const parse = (v: string) => (v.trim() === '' ? Number.NaN : Number(v.replace(/\s/g, '').replace(',', '.')))

export function RoiCalculator() {
  const { t, locale } = useI18n()
  const r = t.investor.roi
  const [v, setV] = useState(DEFAULTS)
  const [useMortgage, setUseMortgage] = useState(false)

  const { input, invalid } = useMemo(() => {
    const n = Object.fromEntries(Object.entries(v).map(([k, s]) => [k, parse(s)])) as Record<Key, number>
    const keys = (Object.keys(n) as Key[]).filter((k) => useMortgage || !['downPaymentPercent', 'annualRatePercent', 'termYears'].includes(k))
    const bad = keys.filter((k) => !Number.isFinite(n[k]) || n[k] < LIMITS[k][0] || n[k] > LIMITS[k][1])
    const value: RoiInput = {
      ...n,
      mortgage: useMortgage ? { downPaymentPercent: n.downPaymentPercent, annualRatePercent: n.annualRatePercent, termYears: n.termYears } : null,
    }
    return { input: value, invalid: new Set(bad) }
  }, [v, useMortgage])
  const result = useMemo(() => (invalid.size === 0 ? calculateRoi(input) : null), [input, invalid])

  const field = (k: Key, label: string, numeric = true) => (
    <Field id={`roi-${k}`} label={label}>
      <Input
        id={`roi-${k}`}
        value={v[k]}
        inputMode={numeric ? 'decimal' : undefined}
        onChange={(e) => setV((prev) => ({ ...prev, [k]: e.target.value }))}
        aria-invalid={invalid.has(k)}
      />
    </Field>
  )
  const money = (n: number) => formatMoney(n, locale)
  const pct = (n: number | null) => (n === null ? r.na : `${formatNumber(n, 2)}%`)

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <Card>
        <CardBody className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 font-semibold">{r.purchase}</legend>
            {field('purchasePrice', r.purchasePrice)}
            {field('closingCosts', r.closingCosts)}
            {field('renovation', r.renovation)}
          </fieldset>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 font-semibold">{r.income}</legend>
            {field('monthlyRent', r.monthlyRent)}
            <div className="grid grid-cols-2 gap-3">
              {field('vacancyPercent', r.vacancy)}
              {field('annualOperatingCosts', r.operatingCosts)}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 font-semibold">{r.exit}</legend>
            <div className="grid grid-cols-3 gap-3">
              {field('holdingYears', r.holdingYears)}
              {field('appreciationPercent', r.appreciation)}
              {field('sellingCostPercent', r.sellingCost)}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 font-semibold">{r.mortgage}</legend>
            <Checkbox label={r.useMortgage} checked={useMortgage} onChange={(e) => setUseMortgage(e.target.checked)} />
            {useMortgage ? (
              <div className="grid grid-cols-3 gap-3">
                {field('downPaymentPercent', r.downPayment)}
                {field('annualRatePercent', r.rate)}
                {field('termYears', r.term)}
              </div>
            ) : null}
          </fieldset>
        </CardBody>
      </Card>

      <div className="flex flex-col gap-6" aria-live="polite">
        {!result ? (
          <FormError message={r.invalid} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Stat label={r.initialInvestment} value={formatMoneyShort(result.initialInvestment, locale)} hint={money(result.initialInvestment)} />
              <Stat label={r.noi} value={formatMoneyShort(result.annualNoi, locale)} />
              {result.loanAmount > 0 ? <Stat label={r.monthlyPayment} value={formatMoneyShort(result.monthlyMortgagePayment, locale)} /> : null}
              <Stat label={r.capRate} value={pct(result.capRate)} />
              <Stat label={r.cashOnCash} value={pct(result.cashOnCash)} />
              <Stat label={r.totalRoi} value={pct(result.totalRoi)} />
              <Stat label={r.irr} value={pct(result.irr)} />
              <Stat label={r.payback} value={result.paybackYears === null ? r.paybackNever : fmt(r.paybackYears, { n: formatNumber(result.paybackYears, 1) })} />
              <Stat label={r.saleValue} value={formatMoneyShort(result.saleValue, locale)} />
              <Stat label={r.netProceeds} value={formatMoneyShort(result.netSaleProceeds, locale)} />
              <Stat label={r.profit} value={formatMoneyShort(result.totalProfit, locale)} />
            </div>
            <Card>
              <CardHeader title={r.chartTitle} />
              <CardBody>
                <div className="h-64 w-full [--s1:#257de0] dark:[--s1:#338ced]" role="img" aria-label={r.chartTitle}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={result.years} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="year" tickFormatter={(y: number) => fmt(r.chartYear, { n: y })} tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
                      <YAxis tickFormatter={(n: number) => formatMoneyShort(n, locale)} tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} axisLine={false} width={96} />
                      <ReferenceLine y={0} stroke="var(--muted)" />
                      <Tooltip
                        contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--fg)' }}
                        labelFormatter={(y) => fmt(r.chartYear, { n: String(y) })}
                        formatter={(n) => [typeof n === 'number' ? money(n) : '—', r.chartCumulative]}
                      />
                      <Line type="monotone" dataKey="cumulative" stroke="var(--s1)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: 'var(--surface)' }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>
            <Card>
              <Table>
                <thead>
                  <tr>
                    <Th>{r.tableYear}</Th>
                    <Th className="text-right">{r.tableCashFlow}</Th>
                    <Th className="text-right">{r.chartCumulative}</Th>
                    <Th className="text-right">{r.tableValue}</Th>
                    <Th className="text-right">{r.tableLoan}</Th>
                  </tr>
                </thead>
                <tbody>
                  {result.years.map((y) => (
                    <tr key={y.year}>
                      <Td>{y.year}</Td>
                      <Td className="text-right tabular-nums">{money(y.cashFlow)}</Td>
                      <Td className="text-right tabular-nums">{money(y.cumulative)}</Td>
                      <Td className="text-right tabular-nums">{money(y.propertyValue)}</Td>
                      <Td className="text-right tabular-nums">{money(y.loanBalance)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}
