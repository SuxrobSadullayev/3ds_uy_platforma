'use client'

import { Check, CheckCheck, FileText, Paperclip, Send, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/form'
import { cn } from '@/lib/cn'
import { fmt, formatDateTime } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { markConversationRead, sendMessage } from '@/server/chat/actions'
import type { ChatMessage } from '@/server/chat/queries'
import { CHAT_ATTACHMENT_MAX_BYTES, CHAT_ATTACHMENT_MIME, CHAT_BODY_MAX } from '@/server/chat/rules'

function mergeMessages(prev: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const known = new Set(prev.map((m) => m.id))
  const fresh = incoming.filter((m) => !known.has(m.id))
  if (fresh.length === 0) return prev
  return [...prev, ...fresh].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export function ChatThread({ conversationId, meId, initial }: { conversationId: string; meId: string; initial: ChatMessage[] }) {
  const { t, locale } = useI18n()
  const c = t.buyer.chat
  const [messages, setMessages] = useState(initial)
  const [live, setLive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [body, setBody] = useState('')
  const [pending, start] = useTransition()
  const listRef = useRef<HTMLOListElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const stickToBottom = useRef(true)
  const lastCreatedAt = useRef(initial.at(-1)?.createdAt ?? new Date().toISOString())

  const markRead = useCallback(() => {
    if (document.visibilityState !== 'visible') return
    void markConversationRead({ conversationId })
  }, [conversationId])

  // Mark the other side's messages read when opened, and again when the tab becomes visible.
  useEffect(() => {
    if (initial.some((m) => m.senderId !== meId && !m.readAt)) markRead()
    const onVisible = () => {
      if (document.visibilityState === 'visible') markRead()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [initial, meId, markRead])

  useEffect(() => {
    const es = new EventSource(`/api/chat/${conversationId}/stream?after=${encodeURIComponent(lastCreatedAt.current)}`)
    es.onopen = () => setLive(true)
    es.onerror = () => setLive(false)
    es.addEventListener('message', (e: MessageEvent<string>) => {
      const m = JSON.parse(e.data) as ChatMessage
      lastCreatedAt.current = m.createdAt
      setMessages((prev) => mergeMessages(prev, [m]))
      if (m.senderId !== meId) markRead()
    })
    es.addEventListener('read', (e: MessageEvent<string>) => {
      const { readerId, at } = JSON.parse(e.data) as { readerId: string; at: string }
      if (readerId === meId) return
      setMessages((prev) => prev.map((m) => (m.senderId === meId && !m.readAt ? { ...m, readAt: at } : m)))
    })
    return () => es.close()
  }, [conversationId, meId, markRead])

  useEffect(() => {
    const el = listRef.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [messages])

  const onScroll = () => {
    const el = listRef.current
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  const pickFile = (f: File | null) => {
    setError(null)
    if (!f) return setFile(null)
    if (!(CHAT_ATTACHMENT_MIME as readonly string[]).includes(f.type)) {
      setError(c.fileType)
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    if (f.size > CHAT_ATTACHMENT_MAX_BYTES) {
      setError(c.fileTooLarge)
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    setFile(f)
  }

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const text = body.trim()
    if ((!text && !file) || pending) return
    const fd = new FormData()
    fd.set('conversationId', conversationId)
    if (text) fd.set('body', text)
    if (file) fd.set('file', file)
    start(async () => {
      const res = await sendMessage(fd)
      if (!res.ok) {
        setError(res.fieldErrors?.body ?? res.error)
        return
      }
      setError(null)
      setBody('')
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
      stickToBottom.current = true
      lastCreatedAt.current = res.data.createdAt
      setMessages((prev) => mergeMessages(prev, [res.data]))
    })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="sr-only" aria-live="polite">
        {live ? c.live : c.reconnecting}
      </p>
      <ol
        ref={listRef}
        onScroll={onScroll}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label={c.title}
        className="flex min-h-[320px] flex-1 flex-col gap-2 overflow-y-auto p-4"
      >
        {messages.length === 0 ? <li className="m-auto text-sm text-muted">{c.noMessages}</li> : null}
        {messages.map((m) => {
          const mine = m.senderId === meId
          return (
            <li key={m.id} className={cn('flex max-w-[85%] flex-col gap-1 sm:max-w-[70%]', mine ? 'self-end items-end' : 'self-start items-start')}>
              <div
                className={cn(
                  'rounded-2xl px-3.5 py-2 text-sm break-words whitespace-pre-wrap',
                  mine ? 'rounded-br-sm bg-brand-600 text-white' : 'rounded-bl-sm bg-surface-2 text-fg',
                )}
              >
                <span className="sr-only">{mine ? c.you : c.newMessage}: </span>
                {m.attachment ? <Attachment message={m} mine={mine} /> : null}
                {m.body ? <p>{m.body}</p> : null}
              </div>
              <p className="flex items-center gap-1 text-[11px] text-muted">
                {/* Node and browser ICU format uz dates differently; the ISO value is identical */}
                <time dateTime={m.createdAt} suppressHydrationWarning>{formatDateTime(m.createdAt, locale)}</time>
                {mine ? (
                  m.readAt ? (
                    <CheckCheck className="size-3.5 text-brand-600 dark:text-brand-200" aria-label={c.read} />
                  ) : (
                    <Check className="size-3.5" aria-label={c.sent} />
                  )
                ) : null}
              </p>
            </li>
          )
        })}
      </ol>

      <form ref={formRef} onSubmit={submit} className="flex flex-col gap-2 border-t border-border p-3">
        <FormError message={error} />
        {file ? (
          <div className="flex items-center gap-2 self-start rounded-lg bg-surface-2 px-3 py-1.5 text-sm">
            <Paperclip className="size-4" aria-hidden />
            <span className="max-w-[16rem] truncate">{file.name}</span>
            <button
              type="button"
              onClick={() => pickFile(null)}
              className="rounded p-0.5 text-muted hover:text-fg"
              aria-label={c.removeAttachment}
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
        <div className="flex items-end gap-2">
          <input
            ref={fileRef}
            id={`chat-file-${conversationId}`}
            type="file"
            accept={CHAT_ATTACHMENT_MIME.join(',')}
            className="sr-only"
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
          />
          <label
            htmlFor={`chat-file-${conversationId}`}
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-muted hover:bg-surface-2 hover:text-fg focus-within:outline-2"
            title={c.attachHint}
          >
            <Paperclip className="size-5" aria-hidden />
            <span className="sr-only">
              {c.attach} ({c.attachHint})
            </span>
          </label>
          <label htmlFor={`chat-body-${conversationId}`} className="sr-only">
            {c.messageLabel}
          </label>
          <textarea
            id={`chat-body-${conversationId}`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={CHAT_BODY_MAX}
            rows={1}
            placeholder={c.placeholder}
            aria-describedby={`chat-hint-${conversationId}`}
            className="max-h-40 min-h-10 flex-1 resize-y rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg placeholder:text-muted focus-visible:border-brand-500"
          />
          <Button type="submit" size="icon" disabled={pending || (!body.trim() && !file)} aria-busy={pending} aria-label={c.send}>
            <Send aria-hidden />
          </Button>
        </div>
        <p id={`chat-hint-${conversationId}`} className="text-xs text-muted">
          {c.sendHint}
        </p>
      </form>
    </div>
  )
}

function Attachment({ message, mine }: { message: ChatMessage; mine: boolean }) {
  const { t } = useI18n()
  const a = message.attachment
  if (!a) return null
  const href = `/api/chat/attachments/${message.id}`
  if (a.kind === 'image') {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="mb-1 block" aria-label={fmt(t.buyer.chat.openAttachment, { name: a.name })}>
        {/* Signed, short-lived private URL behind an auth redirect: not suitable for next/image optimization. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={href} alt={fmt(t.buyer.chat.imageAlt, { name: a.name })} loading="lazy" className="max-h-64 rounded-lg object-contain" />
      </a>
    )
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('mb-1 flex items-center gap-2 underline-offset-2 hover:underline', mine ? 'text-white' : 'text-brand-700 dark:text-brand-200')}
    >
      <FileText className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{a.name}</span>
    </a>
  )
}
