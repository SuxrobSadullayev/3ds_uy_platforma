'use client'

import { MapPin, Plus, Trash2 } from 'lucide-react'
import { useId, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormError, FormSuccess, Input } from '@/components/ui/form'
import { annotationsSchema, type Annotation } from '@/lib/company/media'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { saveAnnotations } from '@/server/company/actions'

type Row = { label: string; note: string; x: string; y: string; z: string }

const toRow = (a: Annotation): Row => ({ label: a.label, note: a.note ?? '', x: String(a.x), y: String(a.y), z: String(a.z) })
const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))

/** Edits labelled points (room names, sizes) placed on a 3D model in model coordinates. */
export function AnnotationEditor({ mediaId, initial, onSaved }: { mediaId: string; initial: Annotation[]; onSaved: (a: Annotation[]) => void }) {
  const { t } = useI18n()
  const m = t.company.media
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<Row[]>(() => initial.map(toRow))
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, start] = useTransition()

  const set = (i: number, k: keyof Row, v: string) => {
    setSaved(false)
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  }

  const save = () => {
    const parsed = annotationsSchema.safeParse(rows.map((r) => ({ label: r.label, note: r.note, x: num(r.x), y: num(r.y), z: num(r.z) })))
    if (!parsed.success) return setError(m.annotationsInvalid)
    setError(null)
    start(async () => {
      const res = await saveAnnotations({ mediaId, annotations: parsed.data })
      if (!res.ok) return setError(res.error)
      setSaved(true)
      onSaved(parsed.data)
    })
  }

  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <MapPin aria-hidden />
        {fmt(m.annotations, { n: initial.length })}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={m.annotationsTitle} className="max-w-3xl">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">{m.annotationsHint}</p>
          {rows.length === 0 ? <p className="text-sm text-muted">{m.noAnnotations}</p> : null}
          <ol className="flex flex-col gap-3">
            {rows.map((r, i) => (
              <li key={i} className="rounded-lg border border-border p-3">
                <fieldset className="grid gap-2 sm:grid-cols-[2fr_repeat(3,1fr)_auto] sm:items-end">
                  <legend className="sr-only">{`${i + 1}`}</legend>
                  <label className="flex flex-col gap-1 text-xs font-medium">
                    {m.label}
                    <Input id={`${uid}-l-${i}`} value={r.label} maxLength={60} onChange={(e) => set(i, 'label', e.target.value)} required />
                  </label>
                  {(['x', 'y', 'z'] as const).map((axis) => (
                    <label key={axis} className="flex flex-col gap-1 text-xs font-medium">
                      {m[axis]}
                      <Input type="number" step="any" inputMode="decimal" value={r[axis]} onChange={(e) => set(i, axis, e.target.value)} required />
                    </label>
                  ))}
                  <Button size="sm" variant="ghost" className="text-danger" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label={`${m.removeAnnotation}: ${r.label || i + 1}`}>
                    <Trash2 aria-hidden />
                  </Button>
                  <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-5">
                    {m.note}
                    <Input value={r.note} maxLength={300} onChange={(e) => set(i, 'note', e.target.value)} />
                  </label>
                </fieldset>
              </li>
            ))}
          </ol>
          <div aria-live="polite">
            <FormError message={error} />
            <FormSuccess message={saved ? m.annotationsSaved : null} />
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              variant="outline"
              disabled={rows.length >= 50}
              onClick={() => {
                setSaved(false)
                setRows((rs) => [...rs, { label: '', note: '', x: '0', y: '0', z: '0' }])
              }}
            >
              <Plus aria-hidden />
              {m.addAnnotation}
            </Button>
            <Button onClick={save} disabled={pending} aria-busy={pending}>
              {m.saveAnnotations}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  )
}
