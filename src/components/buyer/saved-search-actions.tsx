'use client'

import { ExternalLink, Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button, ButtonLink } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/form'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { deleteSavedSearch, setSavedSearchNotify } from '@/server/buyer/actions'

export function SavedSearchActions({ id, name, href, notify }: { id: string; name: string; href: string; notify: boolean }) {
  const { t } = useI18n()
  const s = t.buyer.searches
  const [checked, setChecked] = useState(notify)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  const toggle = (next: boolean) => {
    setChecked(next)
    start(async () => {
      const res = await setSavedSearchNotify({ id, notify: next })
      if (res.ok) setMessage({ ok: true, text: next ? s.notifyOn : s.notifyOff })
      else {
        setChecked(!next)
        setMessage({ ok: false, text: res.error })
      }
    })
  }

  const remove = () => {
    if (!window.confirm(fmt(s.confirmDelete, { name }))) return
    start(async () => {
      const res = await deleteSavedSearch({ id })
      setMessage(res.ok ? { ok: true, text: s.deleted } : { ok: false, text: res.error })
    })
  }

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <Checkbox label={s.notifyLabel} checked={checked} disabled={pending} onChange={(e) => toggle(e.target.checked)} />
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={href} size="sm" variant="outline">
          <ExternalLink aria-hidden />
          {s.open}
        </ButtonLink>
        <Button size="sm" variant="ghost" onClick={remove} disabled={pending} aria-label={`${s.delete}: ${name}`}>
          <Trash2 aria-hidden />
          {s.delete}
        </Button>
      </div>
      <p aria-live="polite" className={message?.ok === false ? 'text-sm text-danger' : 'text-sm text-muted'}>
        {message?.text}
      </p>
    </div>
  )
}
