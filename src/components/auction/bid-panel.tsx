'use client'

import { Loader2 } from 'lucide-react'
import { useId, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FormError, FormSuccess, Input } from '@/components/ui/form'
import { bidSuggestions, type AuctionType } from '@/lib/auction/rules'
import { fmt, formatMoney } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { placeBid, type PlaceBidResult } from '@/server/auctions/actions'

const parseAmount = (v: string) => Number(v.replace(/[\s,]/g, ''))

/** Bid form: min-bid hint, quick increments, custom amount and an explicit confirmation step. */
export function BidPanel({
  auctionId,
  type,
  minBid,
  increment,
  myBid,
  leading,
  onPlaced,
}: {
  auctionId: string
  type: AuctionType
  minBid: number
  increment: number
  myBid: number | null
  leading: boolean
  onPlaced: (r: PlaceBidResult) => void
}) {
  const { t, locale } = useI18n()
  const inputId = useId()
  const [value, setValue] = useState('')
  const [confirming, setConfirming] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [sealedBid, setSealedBid] = useState<number | null>(myBid)
  const [pending, startTransition] = useTransition()

  if (type === 'sealed' && sealedBid !== null) {
    return <FormSuccess message={fmt(t.auction.bid.sealedDone, { amount: formatMoney(sealedBid, locale) })} />
  }

  const review = (amount: number) => {
    setSuccess(null)
    if (!Number.isSafeInteger(amount) || amount <= 0) return setError(t.auction.bid.invalid)
    if (amount < minBid) return setError(fmt(t.auction.bid.tooLow, { amount: formatMoney(minBid, locale) }))
    setError(null)
    setConfirming(amount)
  }

  const submit = (amount: number) =>
    startTransition(async () => {
      const r = await placeBid({ auctionId, amount })
      setConfirming(null)
      if (!r.ok) {
        setError(r.fieldErrors?.amount ?? r.error)
        return
      }
      setValue('')
      setSuccess(t.auction.bid.success)
      if (type === 'sealed') setSealedBid(amount)
      onPlaced(r.data)
    })

  const typed = parseAmount(value)
  return (
    <div className="space-y-3 rounded-lg border border-border p-4">
      <h3 className="font-semibold">{t.auction.bid.title}</h3>
      {type === 'sealed' ? <p className="text-sm text-muted">{t.auction.bid.sealedHint}</p> : null}
      <FormError message={error} />
      <FormSuccess message={success} />
      {confirming !== null ? (
        <div className="space-y-3" role="group" aria-label={t.auction.bid.title}>
          <p className="text-sm font-medium">{fmt(t.auction.bid.confirm, { amount: formatMoney(confirming, locale) })}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="accent" onClick={() => submit(confirming)} disabled={pending} aria-busy={pending} autoFocus>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {t.auction.bid.confirmYes}
            </Button>
            <Button variant="outline" onClick={() => setConfirming(null)} disabled={pending}>
              {t.common.actions.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {!leading ? (
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">{t.auction.bid.quick}</p>
              <div className="grid grid-cols-2 gap-2">
                {(type === 'sealed' ? [minBid] : bidSuggestions(minBid, increment)).map((amount) => (
                  <Button key={amount} variant="outline" size="sm" className="tabular-nums" onClick={() => review(amount)}>
                    {formatMoney(amount, locale)}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              review(typed)
            }}
          >
            <Field id={inputId} label={t.auction.bid.amount} hint={fmt(t.auction.bid.min, { amount: formatMoney(minBid, locale) })}>
              <Input
                id={inputId}
                inputMode="numeric"
                autoComplete="off"
                value={value}
                onChange={(e) => setValue(e.target.value.replace(/[^\d\s]/g, ''))}
                placeholder={String(minBid)}
                aria-describedby={`${inputId}-hint`}
                className="tabular-nums"
              />
            </Field>
            {value && Number.isFinite(typed) && typed > 0 ? <p className="text-sm text-muted tabular-nums">{formatMoney(typed, locale)}</p> : null}
            <Button type="submit" variant="accent" className="w-full" disabled={!value || leading}>
              {t.auction.bid.submit}
            </Button>
          </form>
        </>
      )}
    </div>
  )
}
