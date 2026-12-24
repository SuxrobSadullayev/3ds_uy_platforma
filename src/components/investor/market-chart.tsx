'use client'

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney, formatMoneyShort } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

export type MarketSeries = { name: string; points: { month: string; value: number | null }[] }

// Categorical slots 1–3 (validated all-pairs for CVD), light/dark steps.
const SLOTS = ['var(--s1)', 'var(--s2)', 'var(--s3)'] as const

/** Median price per m² over 12 months for up to 3 districts. The district table below is the table view. */
export function MarketChart({ series, months }: { series: MarketSeries[]; months: string[] }) {
  const { t, locale } = useI18n()
  const data = months.map((month) => {
    const row: Record<string, string | number | null> = { month }
    for (const s of series) row[s.name] = s.points.find((p) => p.month === month)?.value ?? null
    return row
  })
  return (
    <div
      className="h-80 w-full [--s1:#257de0] [--s2:#f47230] [--s3:#00b894] dark:[--s1:#338ced] dark:[--s2:#e76624] dark:[--s3:#00a888]"
      role="img"
      aria-label={t.investor.market.chartTitle}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="month" tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
          <YAxis tickFormatter={(v: number) => formatMoneyShort(v, locale)} tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} axisLine={false} width={96} />
          <Tooltip
            contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--fg)' }}
            formatter={(v) => (typeof v === 'number' ? `${formatMoney(v, locale)}${t.investor.watchlist.perM2}` : '—')}
          />
          {series.length > 1 ? <Legend wrapperStyle={{ color: 'var(--fg)', fontSize: 12 }} /> : null}
          {series.map((s, i) => (
            <Line key={s.name} type="monotone" dataKey={s.name} stroke={SLOTS[i]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: 'var(--surface)' }} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
