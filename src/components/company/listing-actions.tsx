'use client'

import { Archive, CheckCircle2, Pencil, Send, Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button, ButtonLink } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n/client'
import type { ActionResult } from '@/lib/action'
import { deleteDraft, setListingStatus, submitListing } from '@/server/company/actions'

type Status = 'draft' | 'pending' | 'active' | 'rejected' | 'sold' | 'archived'

/** Row actions for one listing; each action asks for confirmation when it is destructive. */
export function ListingActions({ id, status, canWrite }: { id: string; status: Status; canWrite: boolean }) {
  const { t } = useI18n()
  const a = t.company.listings.act
  const [pending, start] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const run = (fn: () => Promise<ActionResult<unknown>>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return
    setMessage(null)
    start(async () => {
      const res = await fn()
      setMessage(res.ok ? { ok: true, text: a.done } : { ok: false, text: res.error })
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-1">
        {status !== 'sold' ? (
          <ButtonLink href={`/kompaniya/elonlar/${id}`} size="sm" variant="outline" aria-label={a.edit}>
            <Pencil aria-hidden />
            <span className="hidden xl:inline">{a.edit}</span>
          </ButtonLink>
        ) : null}
        {canWrite && ['draft', 'rejected', 'archived'].includes(status) ? (
          <Button size="sm" disabled={pending} onClick={() => run(() => submitListing({ id }))} aria-label={a.submit}>
            <Send aria-hidden />
            <span className="hidden xl:inline">{a.submit}</span>
          </Button>
        ) : null}
        {canWrite && status === 'active' ? (
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => setListingStatus({ id, status: 'sold' }), a.confirmSold)} aria-label={a.markSold}>
            <CheckCircle2 aria-hidden />
            <span className="hidden xl:inline">{a.markSold}</span>
          </Button>
        ) : null}
        {canWrite && ['draft', 'pending', 'active', 'rejected'].includes(status) ? (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setListingStatus({ id, status: 'archived' }), a.confirmArchive)} aria-label={a.archive} title={a.archive}>
            <Archive aria-hidden />
          </Button>
        ) : null}
        {canWrite && status === 'draft' ? (
          <Button size="sm" variant="ghost" className="text-danger" disabled={pending} onClick={() => run(() => deleteDraft({ id }), a.confirmDelete)} aria-label={a.deleteDraft} title={a.deleteDraft}>
            <Trash2 aria-hidden />
          </Button>
        ) : null}
      </div>
      <p aria-live="polite" className={message?.ok ? 'text-xs text-muted' : 'text-xs text-danger'}>
        {message?.text}
      </p>
    </div>
  )
}
