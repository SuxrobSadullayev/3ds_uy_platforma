'use client'

import { Bot, Loader2, Send, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Fragment, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'

type Message = { role: 'user' | 'assistant'; content: string }

const MAX_INPUT = 1000
const HISTORY = 10
const PROPERTY_PATH = /^\/mulklar\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i

/** Turns relative paths like "/ipoteka" in answers into links. */
function linkify(text: string): ReactNode[] {
  return text.split(/((?:^|(?<=\s))\/[a-z0-9][a-z0-9\-/]*[a-z0-9])/gi).map((part, i) =>
    i % 2 === 1 ? (
      <Link key={i} href={part} className="font-medium text-brand-600 underline underline-offset-2 dark:text-brand-200">
        {part}
      </Link>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}

/**
 * Floating AI assistant (TZ 5.4). Mount once in the root layout: `<AssistantWidget />`.
 * On /mulklar/<id> pages it sends the property id so the assistant can answer about that listing.
 */
export function AssistantWidget() {
  const { t } = useI18n()
  const w = t.ai.widget
  const pathname = usePathname()
  const propertyId = pathname.match(PROPERTY_PATH)?.[1]
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const panelId = useId()
  const titleId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages, busy])
  useEffect(() => () => abortRef.current?.abort(), [])

  const close = () => {
    setOpen(false)
    toggleRef.current?.focus()
  }

  async function send() {
    const text = input.trim()
    if (!text || busy) return
    if (text.length > MAX_INPUT) {
      setError(w.tooLong)
      return
    }
    const history: Message[] = [...messages, { role: 'user', content: text }]
    setMessages([...history, { role: 'assistant', content: '' }])
    setInput('')
    setError(null)
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-HISTORY), propertyId }),
        signal: controller.signal,
      })
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        throw new Error(res.status === 429 || res.status === 400 || res.status === 413 ? (body?.error ?? w.error) : w.error)
      }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let answer = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        answer += decoder.decode(value, { stream: true })
        setMessages([...history, { role: 'assistant', content: answer }])
      }
      answer += decoder.decode()
      if (!answer.trim()) throw new Error(w.error)
      setMessages([...history, { role: 'assistant', content: answer }])
    } catch (err) {
      if (controller.signal.aborted) return
      setMessages(history)
      setError(err instanceof Error && err.message ? err.message : w.error)
    } finally {
      setBusy(false)
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void send()
    }
  }

  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-3 print:hidden">
      {open ? (
        <section
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          onKeyDown={(e) => e.key === 'Escape' && close()}
          className="flex h-[min(36rem,calc(100dvh-6rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-card border border-border bg-surface text-fg shadow-xl"
        >
          <header className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
            <div>
              <h2 id={titleId} className="font-semibold">
                {w.title}
              </h2>
              <p className="text-xs text-muted">{w.subtitle}</p>
            </div>
            <button type="button" onClick={close} className="rounded p-1 text-muted hover:bg-surface-2 hover:text-fg" aria-label={w.close}>
              <X className="size-5" aria-hidden />
            </button>
          </header>
          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm" aria-live="polite" aria-busy={busy}>
            <p className="rounded-lg bg-surface-2 px-3 py-2">{w.greeting}</p>
            {messages.map((m, i) => (
              <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <p
                  className={cn(
                    'max-w-[85%] rounded-lg px-3 py-2 break-words whitespace-pre-wrap',
                    m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-surface-2',
                  )}
                >
                  <span className="sr-only">{m.role === 'user' ? w.you : w.assistant}: </span>
                  {m.role === 'assistant' ? (m.content ? linkify(m.content) : <span className="text-muted">{w.thinking}</span>) : m.content}
                </p>
              </div>
            ))}
            {error ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>
          <form
            className="border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault()
              void send()
            }}
          >
            <div className="flex items-end gap-2">
              <label htmlFor={`${panelId}-input`} className="sr-only">
                {w.placeholder}
              </label>
              <textarea
                id={`${panelId}-input`}
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                maxLength={MAX_INPUT}
                rows={2}
                placeholder={w.placeholder}
                className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm placeholder:text-muted focus-visible:border-brand-500"
              />
              <Button type="submit" size="icon" disabled={busy || !input.trim()} aria-label={w.send}>
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
              </Button>
            </div>
            <div className="mt-1 flex justify-between gap-2 text-[11px] text-muted">
              <span>{w.disclaimer}</span>
              <span className="tabular-nums">{fmt(w.charCount, { n: input.length })}</span>
            </div>
          </form>
        </section>
      ) : null}
      <button
        ref={toggleRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={open ? w.close : w.open}
        className="flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-accent-600 text-white shadow-lg transition-transform hover:scale-105"
      >
        {open ? <X className="size-6" aria-hidden /> : <Bot className="size-6" aria-hidden />}
      </button>
    </div>
  )
}
