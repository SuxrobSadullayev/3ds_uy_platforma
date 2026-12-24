'use client'

import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import type { AvmResult } from '@/lib/avm/model'
import { fmt, formatMoney, formatNumber } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import type { ComparableCard } from '@/server/avm/service'

export function ConfidenceBadge({ confidence }: { confidence: number }) {
  const { t } = useI18n()
  const [tone, label] =
    confidence >= 70 ? (['success', t.avm.result.confidenceHigh] as const) : confidence >= 40 ? (['warning', t.avm.result.confidenceMedium] as const) : (['danger', t.avm.result.confidenceLow] as const)
  return (
    <Badge tone={tone} title={fmt(t.avm.result.confidence, { value: confidence })}>
      {label} · {confidence}%
    </Badge>
  )
}

export function ValuationResultCard({ result, comparables }: { result: AvmResult; comparables: ComparableCard[] }) {
  const { t, locale } = useI18n()
  if (!result.ok) {
    return (
      <Card>
        <CardBody>
          <p className="font-semibold">{t.avm.result.noData}</p>
          <p className="mt-1 text-sm text-muted">{t.avm.result.noDataText}</p>
        </CardBody>
      </Card>
    )
  }
  return (
    <Card>
      <CardHeader title={t.avm.result.title} action={<ConfidenceBadge confidence={result.confidence} />} />
      <CardBody className="flex flex-col gap-4">
        <div>
          <p className="text-3xl font-bold tabular-nums">{formatMoney(result.estimate, locale)}</p>
          <p className="mt-1 text-sm text-muted tabular-nums">
            {fmt(t.avm.result.range, { low: formatMoney(result.low, locale), high: formatMoney(result.high, locale) })} (±{formatNumber(result.rangePercent * 100, 0)}%)
          </p>
          <p className="text-sm text-muted tabular-nums">{fmt(t.avm.result.perM2, { value: formatMoney(result.pricePerM2, locale) })}</p>
          <p className="text-sm text-muted">{fmt(t.avm.result.sample, { n: result.sampleSize })}</p>
        </div>
        {result.notes.length > 0 ? (
          <ul className="list-inside list-disc text-sm text-muted">
            {result.notes.map((n) => (
              <li key={n}>{t.avm.notes[n]}</li>
            ))}
          </ul>
        ) : null}
        {comparables.length > 0 ? (
          <div>
            <h3 className="mb-2 text-sm font-semibold">{t.avm.result.comparables}</h3>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {comparables.map((c) => (
                <li key={c.id}>
                  <Link href={`/mulklar/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-surface-2">
                    <span className="font-medium">{c.title}</span>
                    <span className="text-muted tabular-nums">
                      {c.district} · {formatNumber(c.areaM2)} {t.common.units.m2} · {c.rooms} {t.common.units.rooms} · {formatMoney(c.price, locale)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="text-xs text-muted">{t.avm.result.disclaimer}</p>
      </CardBody>
    </Card>
  )
}
