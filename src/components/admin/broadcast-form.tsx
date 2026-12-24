'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, FormError, FormSuccess, Input, Select, Textarea } from '@/components/ui/form'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import type { Role } from '@/lib/db/schema'
import { previewBroadcast, sendBroadcast } from '@/server/admin/actions'

const ROLES: Role[] = ['buyer', 'investor', 'realtor', 'company', 'bank', 'state_operator', 'super_admin']

/** Two-step broadcast: preview the recipient count, then confirm and send. */
export function BroadcastForm() {
  const { t } = useI18n()
  const b = t.admin.broadcast
  const [form, setForm] = useState({ audience: 'all' as Role | 'all', title: '', body: '', link: '', sms: false, email: false })
  const [count, setCount] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [sent, setSent] = useState<number | null>(null)
  const [pending, start] = useTransition()
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }))
    setCount(null)
    setSent(null)
  }
  const payload = { ...form, link: form.link || undefined }

  const preview = () =>
    start(async () => {
      setError(null)
      const r = await previewBroadcast(payload)
      setFieldErrors(r.ok ? {} : (r.fieldErrors ?? {}))
      if (r.ok) setCount(r.data.count)
      else setError(r.error)
    })
  const send = () =>
    start(async () => {
      setError(null)
      const r = await sendBroadcast(payload)
      if (r.ok) {
        setSent(r.data.count)
        setCount(null)
        setFieldErrors({})
        setForm((f) => ({ ...f, title: '', body: '', link: '' }))
      } else {
        setError(r.error)
        setFieldErrors(r.fieldErrors ?? {})
        setCount(null)
      }
    })

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        preview()
      }}
    >
      <div aria-live="polite">
        <FormError message={error} />
        <FormSuccess message={sent !== null ? fmt(b.sent, { n: sent }) : null} />
      </div>
      <Field id="audience" label={b.audience}>
        <Select id="audience" value={form.audience} onChange={(e) => set('audience', e.target.value as Role | 'all')}>
          <option value="all">{b.allUsers}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t.common.roles[r]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="title" label={b.msgTitle} error={fieldErrors.title || undefined}>
        <Input id="title" value={form.title} maxLength={120} required onChange={(e) => set('title', e.target.value)} aria-invalid={!!fieldErrors.title} />
      </Field>
      <Field id="body" label={b.body} error={fieldErrors.body || undefined}>
        <Textarea id="body" value={form.body} maxLength={1000} required onChange={(e) => set('body', e.target.value)} aria-invalid={!!fieldErrors.body} />
      </Field>
      <Field id="link" label={b.link} hint={b.linkHint} error={fieldErrors.link || undefined}>
        <Input id="link" value={form.link} maxLength={300} placeholder="/auktsion" onChange={(e) => set('link', e.target.value)} aria-invalid={!!fieldErrors.link} />
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{b.channels}</legend>
        <Checkbox label={b.inApp} checked disabled readOnly />
        <Checkbox label={b.sms} checked={form.sms} onChange={(e) => set('sms', e.target.checked)} />
        <Checkbox label={b.email} checked={form.email} onChange={(e) => set('email', e.target.checked)} />
      </fieldset>

      {count === null ? (
        <Button type="submit" className="self-start" disabled={pending} aria-busy={pending}>
          {b.preview}
        </Button>
      ) : (
        <div className="flex flex-col gap-3 rounded-card border border-border bg-surface-2 p-4" role="region" aria-label={b.confirmTitle}>
          <p className="font-medium">{b.confirmTitle}</p>
          <p className="text-sm">{count > 0 ? fmt(b.recipients, { n: count }) : b.noRecipients}</p>
          <div className="flex gap-2">
            <Button type="button" variant="accent" onClick={send} disabled={pending || count === 0} aria-busy={pending}>
              {b.send}
            </Button>
            <Button type="button" variant="outline" onClick={() => setCount(null)} disabled={pending}>
              {b.edit}
            </Button>
          </div>
        </div>
      )}
    </form>
  )
}
