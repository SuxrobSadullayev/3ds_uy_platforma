'use client'

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney, formatMoneyShort, formatNumber } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

export type ChartPoint = { label: string; value: number }

const BRAND = '#2563eb' // brand-500: readable on both light and dark surfaces
const axis = { fill: 'currentColor', fontSize: 12 }

/** Single-series chart (one hue, no legend) with hover tooltip and an accessible table fallback. */
export function AdminChart({
  data,
  kind,
  money = false,
  title,
  labelHeader,
}: {
  labelHeader: string
  data: ChartPoint[]
  kind: 'line' | 'bar' | 'hbar'
  money?: boolean
  title: string
}) {
  const { t, locale } = useI18n()
  const short = (v: number) => (money ? formatMoneyShort(v, locale) : formatNumber(v, 0))
  const full = (v: number) => (money ? formatMoney(v, locale) : formatNumber(v, 0))
  const tooltip = (
    <Tooltip
      cursor={{ fill: 'var(--surface-2)', stroke: 'var(--border)' }}
      contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--fg)' }}
      formatter={(v) => [full(Number(v)), title]}
    />
  )
  const height = kind === 'hbar' ? Math.max(160, data.length * 36) : 240
  return (
    <figure className="text-muted">
      <div style={{ height }} role="img" aria-label={title}>
        <ResponsiveContainer width="100%" height="100%">
          {kind === 'line' ? (
            <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={axis} tickFormatter={(d: string) => d.slice(5)} minTickGap={16} stroke="var(--border)" />
              <YAxis tick={axis} tickFormatter={short} width={money ? 90 : 40} allowDecimals={false} stroke="var(--border)" />
              {tooltip}
              <Line type="monotone" dataKey="value" stroke={BRAND} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            </LineChart>
          ) : kind === 'bar' ? (
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={axis} stroke="var(--border)" interval={0} />
              <YAxis tick={axis} tickFormatter={short} width={money ? 90 : 40} allowDecimals={false} stroke="var(--border)" />
              {tooltip}
              <Bar dataKey="value" fill={BRAND} radius={[4, 4, 0, 0]} maxBarSize={48} />
            </BarChart>
          ) : (
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--border)" horizontal={false} />
              <XAxis type="number" tick={axis} tickFormatter={short} allowDecimals={false} stroke="var(--border)" />
              <YAxis type="category" dataKey="label" tick={axis} width={150} stroke="var(--border)" />
              {tooltip}
              <Bar dataKey="value" fill={BRAND} radius={[0, 4, 4, 0]} maxBarSize={24} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">{t.admin.common.tableView}</summary>
        <table className="mt-2 w-full text-left text-fg">
          <thead>
            <tr>
              <th scope="col" className="py-1 font-medium text-muted">{labelHeader}</th>
              <th scope="col" className="py-1 text-right font-medium text-muted">{t.admin.common.value}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label} className="border-t border-border">
                <td className="py-1">{d.label}</td>
                <td className="py-1 text-right tabular-nums">{full(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
