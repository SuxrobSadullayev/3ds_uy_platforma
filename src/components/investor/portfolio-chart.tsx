'use client'

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney, formatMoneyShort } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

export type PortfolioChartRow = { name: string; cost: number; value: number | null }

/** Cost vs current value per holding (two series → legend; the holdings table is the table view). */
export function PortfolioChart({ rows }: { rows: PortfolioChartRow[] }) {
  const { t, locale } = useI18n()
  return (
    <div className="h-72 w-full [--s1:#257de0] [--s2:#f47230] dark:[--s1:#338ced] dark:[--s2:#e76624]" role="img" aria-label={t.investor.portfolio.chartTitle}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 8 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} axisLine={{ stroke: 'var(--border)' }} interval={0} />
          <YAxis tickFormatter={(v: number) => formatMoneyShort(v, locale)} tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} axisLine={false} width={96} />
          <Tooltip
            cursor={{ fill: 'var(--surface-2)' }}
            contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--fg)' }}
            formatter={(v) => (typeof v === 'number' ? formatMoney(v, locale) : t.investor.portfolio.notValued)}
          />
          <Legend wrapperStyle={{ color: 'var(--fg)', fontSize: 12 }} />
          <Bar dataKey="cost" name={t.investor.portfolio.chartCost} fill="var(--s1)" radius={[4, 4, 0, 0]} maxBarSize={36} />
          <Bar dataKey="value" name={t.investor.portfolio.chartValue} fill="var(--s2)" radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
