'use client'

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDate, formatMoney, formatMoneyShort } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

/** Price over time; a visually hidden table carries the same data for screen readers. */
/** `label` / `priceLabel` are formatted on the server so the accessible table hydrates identically. */
export function PriceHistoryChart({ points }: { points: { at: string; price: number; label: string; priceLabel: string }[] }) {
  const { t, locale } = useI18n()
  const data = points.map((p) => ({ ...p, ts: new Date(p.at).getTime() }))
  return (
    <figure>
      <div className="h-64 w-full" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="ts"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v: number) => formatDate(new Date(v), locale)}
              stroke="var(--muted)"
              fontSize={12}
              minTickGap={24}
            />
            <YAxis tickFormatter={(v: number) => formatMoneyShort(v, locale)} stroke="var(--muted)" fontSize={12} width={96} domain={['auto', 'auto']} />
            <Tooltip
              labelFormatter={(v) => formatDate(new Date(Number(v)), locale)}
              formatter={(v) => [formatMoney(Number(v), locale), t.property.history.price]}
              contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--fg)' }}
            />
            <Line type="stepAfter" dataKey="price" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        <table>
          <caption>{t.property.history.title}</caption>
          <thead>
            <tr>
              <th scope="col">{t.property.history.date}</th>
              <th scope="col">{t.property.history.price}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.at}>
                <td>{p.label}</td>
                <td>{p.priceLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  )
}
