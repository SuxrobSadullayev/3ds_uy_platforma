'use client'

import { RotateCcw, Upload, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Select } from '@/components/ui/form'
import { cn } from '@/lib/cn'
import { MEDIA_CLIENT_RULES, MEDIA_KINDS, mimeForFile, type MediaItem, type MediaKind } from '@/lib/company/media'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

type ItemStatus = 'waiting' | 'uploading' | 'finishing' | 'done' | 'error' | 'cancelled'
type QueueItem = { key: string; file: File; kind: MediaKind; mime: string; status: ItemStatus; progress: number; error?: string }

type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string }
type Ticket = { uploadId: string; url: string; method: 'PUT'; headers: Record<string, string> }

const CONCURRENCY = 2

async function postJson<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const json = (await res.json().catch(() => null)) as ApiResult<T> | null
  return json ?? { ok: false, error: `HTTP ${res.status}` }
}

/** Drag-and-drop uploader: direct PUT to storage with per-file progress, cancel and retry. */
export function MediaUploader({ propertyId, onUploaded }: { propertyId: string; onUploaded: (m: MediaItem) => void }) {
  const { t } = useI18n()
  const m = t.company.media
  const uid = useId()
  const [kind, setKind] = useState<MediaKind>('image')
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const xhrs = useRef(new Map<string, XMLHttpRequest>())
  const started = useRef(new Set<string>())

  const patch = useCallback((key: string, p: Partial<QueueItem>) => {
    setQueue((q) => q.map((i) => (i.key === key ? { ...i, ...p } : i)))
  }, [])

  const addFiles = (files: FileList | File[]) => {
    const rule = MEDIA_CLIENT_RULES[kind]
    const items: QueueItem[] = [...files].map((file) => {
      const mime = mimeForFile(kind, file.name)
      const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`
      if (!mime) return { key, file, kind, mime: '', status: 'error', progress: 0, error: m.badType }
      if (file.size > rule.maxMb * 1024 * 1024) return { key, file, kind, mime, status: 'error', progress: 0, error: fmt(m.tooLarge, { mb: rule.maxMb }) }
      return { key, file, kind, mime, status: 'waiting', progress: 0 }
    })
    setQueue((q) => [...q, ...items])
  }

  const upload = useCallback(
    async (item: QueueItem) => {
      patch(item.key, { status: 'uploading', progress: 0, error: undefined })
      try {
        const begin = await postJson<Ticket>('/api/uploads', { propertyId, kind: item.kind, fileName: item.file.name, mimeType: item.mime, size: item.file.size })
        if (!begin.ok) return patch(item.key, { status: 'error', error: begin.error })
        const ticket = begin.data

        const putStatus = await new Promise<number | 'abort' | 'network'>((resolve) => {
          const xhr = new XMLHttpRequest()
          xhrs.current.set(item.key, xhr)
          xhr.open(ticket.method, ticket.url)
          for (const [h, v] of Object.entries(ticket.headers)) xhr.setRequestHeader(h, v)
          xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) patch(item.key, { progress: Math.min(99, Math.round((e.loaded / e.total) * 100)) })
          }
          xhr.onload = () => resolve(xhr.status)
          xhr.onerror = () => resolve('network')
          xhr.onabort = () => resolve('abort')
          xhr.send(item.file)
        })
        xhrs.current.delete(item.key)
        if (putStatus === 'abort') return patch(item.key, { status: 'cancelled' })
        if (putStatus === 'network') return patch(item.key, { status: 'error', error: m.networkError })
        if (putStatus < 200 || putStatus >= 300) return patch(item.key, { status: 'error', error: fmt(m.uploadFailed, { status: putStatus }) })

        patch(item.key, { status: 'finishing', progress: 100 })
        const done = await postJson<MediaItem>('/api/uploads/complete', { uploadId: ticket.uploadId })
        if (!done.ok) return patch(item.key, { status: 'error', error: done.error })
        patch(item.key, { status: 'done' })
        onUploaded(done.data)
      } catch {
        xhrs.current.delete(item.key)
        patch(item.key, { status: 'error', error: m.networkError })
      }
    },
    [m.networkError, m.uploadFailed, onUploaded, patch, propertyId],
  )

  // Start waiting items while fewer than CONCURRENCY uploads run.
  useEffect(() => {
    const running = queue.filter((i) => i.status === 'uploading' || i.status === 'finishing').length
    const next = queue.filter((i) => i.status === 'waiting' && !started.current.has(i.key)).slice(0, Math.max(0, CONCURRENCY - running))
    for (const item of next) {
      started.current.add(item.key)
      void upload(item)
    }
  }, [queue, upload])

  // Abort in-flight uploads when leaving the page.
  useEffect(() => {
    const map = xhrs.current
    return () => map.forEach((x) => x.abort())
  }, [])

  const cancel = (key: string) => {
    const xhr = xhrs.current.get(key)
    if (xhr) xhr.abort()
    else patch(key, { status: 'cancelled' })
  }
  const retry = (key: string) => {
    started.current.delete(key)
    patch(key, { status: 'waiting', progress: 0, error: undefined })
  }
  const dismiss = (key: string) => setQueue((q) => q.filter((i) => i.key !== key))

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files)
  }

  const statusText = (i: QueueItem) =>
    i.status === 'waiting'
      ? m.waiting
      : i.status === 'uploading'
        ? fmt(m.uploading, { p: i.progress })
        : i.status === 'finishing'
          ? m.finishing
          : i.status === 'done'
            ? m.done
            : i.status === 'cancelled'
              ? m.cancelled
              : (i.error ?? m.networkError)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,16rem)_1fr] sm:items-start">
        <Field id={`${uid}-kind`} label={m.kindLabel} hint={m.kindHints[kind]}>
          <Select id={`${uid}-kind`} value={kind} onChange={(e) => setKind(e.target.value as MediaKind)}>
            {MEDIA_KINDS.map((k) => (
              <option key={k} value={k}>
                {m.kinds[k]}
              </option>
            ))}
          </Select>
        </Field>
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={cn(
            'flex flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-border px-4 py-8 text-center transition-colors',
            dragOver && 'border-brand-500 bg-brand-50 dark:bg-brand-900',
          )}
        >
          <Upload className="size-6 text-muted" aria-hidden />
          <p className="text-sm">
            {m.dropzone} {m.or}
          </p>
          <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            {m.choose}
          </Button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={MEDIA_CLIENT_RULES[kind].accept}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              if (e.target.files?.length) addFiles(e.target.files)
              e.target.value = ''
            }}
          />
          {kind === 'model3d' ? <p className="max-w-md text-xs text-muted">{m.gltfNote}</p> : null}
          {kind === 'floorplan' ? <p className="max-w-md text-xs text-muted">{m.svgNote}</p> : null}
        </div>
      </div>

      {queue.length > 0 ? (
        <section aria-label={m.queue}>
          <ul className="flex flex-col gap-2">
            {queue.map((i) => (
              <li key={i.key} className="rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{i.file.name}</p>
                    <p
                      className={cn('text-xs', i.status === 'error' ? 'text-danger' : 'text-muted')}
                      aria-live={i.status === 'error' || i.status === 'done' ? 'assertive' : 'off'}
                    >
                      {m.kinds[i.kind]} · {fmt(m.sizeMb, { mb: (i.file.size / 1024 / 1024).toFixed(1) })} · {statusText(i)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {i.status === 'uploading' || i.status === 'waiting' ? (
                      <Button size="sm" variant="ghost" onClick={() => cancel(i.key)} aria-label={`${m.cancel}: ${i.file.name}`}>
                        <X aria-hidden />
                      </Button>
                    ) : null}
                    {(i.status === 'error' || i.status === 'cancelled') && i.mime ? (
                      <Button size="sm" variant="outline" onClick={() => retry(i.key)}>
                        <RotateCcw aria-hidden />
                        {m.retry}
                      </Button>
                    ) : null}
                    {i.status === 'done' || i.status === 'error' || i.status === 'cancelled' ? (
                      <Button size="sm" variant="ghost" onClick={() => dismiss(i.key)} aria-label={`${m.dismiss}: ${i.file.name}`}>
                        <X aria-hidden />
                      </Button>
                    ) : null}
                  </div>
                </div>
                {i.status === 'uploading' || i.status === 'finishing' ? (
                  <progress className="mt-2 h-1.5 w-full accent-brand-600" max={100} value={i.progress} aria-label={i.file.name} />
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
