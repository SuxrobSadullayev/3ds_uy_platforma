'use client'

import { ArrowDown, ArrowUp, Box, FileVideo, MapPin, Star, Trash2 } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useState, useTransition } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { makeCover, moveItem, type MediaItem } from '@/lib/company/media'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { deleteMedia, reorderMedia } from '@/server/company/actions'
import { AnnotationEditor } from './annotation-editor'
import { MediaUploader } from './media-uploader'

function Preview({ item }: { item: MediaItem }) {
  if (item.mimeType.startsWith('image/')) {
    // SVG floor plans go through <img> (never inlined), so embedded scripts cannot run.
    return <Image src={item.url} alt="" fill sizes="160px" className="object-cover" unoptimized />
  }
  if (item.mimeType === 'video/mp4') return <video src={item.url} preload="metadata" muted className="h-full w-full object-cover" aria-hidden />
  return (
    <span className="flex h-full items-center justify-center text-muted">
      {item.kind === 'model3d' ? <Box className="size-8" aria-hidden /> : <FileVideo className="size-8" aria-hidden />}
    </span>
  )
}

/** Uploaded media of a listing: upload, reorder, set cover, delete, and 3D annotations. */
export function MediaManager({ propertyId, initial }: { propertyId: string; initial: MediaItem[] }) {
  const { t } = useI18n()
  const m = t.company.media
  const [items, setItems] = useState<MediaItem[]>(initial)
  const [pending, start] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const router = useRouter()

  const onUploaded = useCallback(
    (item: MediaItem) => {
      setItems((xs) => (xs.some((x) => x.id === item.id) ? xs : [...xs, item]))
      router.refresh()
    },
    [router],
  )

  const reorder = (id: string, op: 'up' | 'down' | 'cover') =>
    start(async () => {
      setMessage(null)
      const res = await reorderMedia({ mediaId: id, op })
      if (!res.ok) return setMessage({ ok: false, text: res.error })
      setItems((xs) => {
        const ids = xs.map((x) => x.id)
        const order = op === 'cover' ? makeCover(ids, id) : moveItem(ids, id, op)
        return order.map((oid, i) => ({ ...(xs.find((x) => x.id === oid) as MediaItem), sortOrder: i }))
      })
    })

  const remove = (id: string) => {
    if (!window.confirm(m.confirmRemove)) return
    start(async () => {
      setMessage(null)
      const res = await deleteMedia({ mediaId: id })
      if (!res.ok) return setMessage({ ok: false, text: res.error })
      setItems((xs) => xs.filter((x) => x.id !== id))
      router.refresh()
    })
  }

  const coverId = items.find((x) => x.kind === 'image')?.id

  return (
    <div className="flex flex-col gap-6">
      <MediaUploader propertyId={propertyId} onUploaded={onUploaded} />

      <section aria-labelledby="media-library">
        <h3 id="media-library" className="mb-3 font-semibold">
          {m.library} <span className="text-sm font-normal text-muted">({items.length})</span>
        </h3>
        <p aria-live="polite" className={message?.ok === false ? 'mb-2 text-sm text-danger' : 'sr-only'}>
          {message?.text}
        </p>
        {items.length === 0 ? (
          <p className="rounded-card border border-dashed border-border p-6 text-center text-sm text-muted">{m.empty}</p>
        ) : (
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, i) => (
              <li key={item.id} className="flex flex-col overflow-hidden rounded-card border border-border bg-surface">
                <div className="relative aspect-video bg-surface-2">
                  <Preview item={item} />
                  <div className="absolute top-2 left-2 flex gap-1">
                    <Badge tone="neutral">{m.kinds[item.kind]}</Badge>
                    {item.id === coverId ? (
                      <Badge tone="brand">
                        <Star className="size-3" aria-hidden />
                        {m.cover}
                      </Badge>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <p className="text-xs text-muted">
                    {fmt(m.position, { n: i + 1 })} · {fmt(m.sizeMb, { mb: (item.sizeBytes / 1024 / 1024).toFixed(1) })} ·{' '}
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-brand-600 underline dark:text-brand-200">
                      {m.open}
                    </a>
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <Button size="sm" variant="outline" disabled={pending || i === 0} onClick={() => reorder(item.id, 'up')} aria-label={`${m.moveUp}: ${fmt(m.position, { n: i + 1 })}`}>
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending || i === items.length - 1}
                      onClick={() => reorder(item.id, 'down')}
                      aria-label={`${m.moveDown}: ${fmt(m.position, { n: i + 1 })}`}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                    {item.kind === 'image' && item.id !== coverId ? (
                      <Button size="sm" variant="outline" disabled={pending} onClick={() => reorder(item.id, 'cover')}>
                        <Star aria-hidden />
                        {m.makeCover}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger"
                      disabled={pending}
                      onClick={() => remove(item.id)}
                      aria-label={`${m.remove}: ${fmt(m.position, { n: i + 1 })}`}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                  {item.kind === 'model3d' ? (
                    <AnnotationEditor
                      mediaId={item.id}
                      initial={item.annotations ?? []}
                      onSaved={(annotations) => setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, annotations } : x)))}
                    />
                  ) : null}
                  {item.kind === 'model3d' && item.annotations?.length ? (
                    <p className="flex items-center gap-1 text-xs text-muted">
                      <MapPin className="size-3" aria-hidden />
                      {item.annotations.map((a) => a.label).join(', ')}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
