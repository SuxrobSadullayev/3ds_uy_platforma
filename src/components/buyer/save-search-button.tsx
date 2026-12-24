'use client'

import { Bookmark } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useId, useState, useTransition, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Checkbox, Field, FormError, FormSuccess, Input } from '@/components/ui/form'
import { useI18n } from '@/lib/i18n/client'
import { saveSearch } from '@/server/buyer/actions'

/**
 * "Save this search" for the catalog page: stores the current URL filters as a saved search with alerts.
 * Mount it in the catalog toolbar; it reads the filters from the URL itself.
 */
export function SaveSearchButton({ className }: { className?: string }) {
  const { t } = useI18n()
  const s = t.buyer.searches
  const params = useSearchParams()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, start] = useTransition()

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const name = String(fd.get('name') ?? '').trim()
    start(async () => {
      const res = await saveSearch({ query: params.toString(), name: name || undefined, notify: fd.get('notify') === 'on' })
      if (res.ok) {
        setSaved(true)
        setError(null)
      } else setError(res.error)
    })
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className={className}
        onClick={() => {
          setOpen(true)
          setSaved(false)
          setError(null)
        }}
      >
        <Bookmark aria-hidden />
        {s.save}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={s.saveTitle}>
        {saved ? (
          <div className="flex flex-col gap-4">
            <FormSuccess message={s.saved} />
            <Link href="/xaridor/qidiruvlar" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-200">
              {s.viewSaved}
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <FormError message={error} />
            <Field id={`${id}-name`} label={s.nameLabel} hint={s.nameHint}>
              <Input id={`${id}-name`} name="name" maxLength={80} autoComplete="off" />
            </Field>
            <Checkbox name="notify" defaultChecked label={s.notifyLabel} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)}>
                {t.common.actions.cancel}
              </Button>
              <Button type="submit" disabled={pending} aria-busy={pending}>
                {t.common.actions.save}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  )
}
