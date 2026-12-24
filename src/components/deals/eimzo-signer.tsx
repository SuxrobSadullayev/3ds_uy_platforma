'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FormError, Select } from '@/components/ui/form'
import { fmt } from '@/lib/format'
import { useI18n } from '@/lib/i18n/client'
import { signWithEimzo } from '@/server/documents/actions'

const EIMZO_URL = 'wss://127.0.0.1:64443/service/cryptapi'

type Cert = { disk: string; path: string; name: string; alias: string }
type EimzoReply = { success?: boolean; reason?: string; [k: string]: unknown }

/** Minimal client for the local E-IMZO app's JSON-over-WebSocket API (one request in flight at a time). */
class EimzoClient {
  private queue: { resolve: (v: EimzoReply) => void; reject: (e: Error) => void }[] = []
  private constructor(private ws: WebSocket) {
    ws.onmessage = (ev) => {
      const next = this.queue.shift()
      if (!next) return
      try {
        next.resolve(JSON.parse(String(ev.data)) as EimzoReply)
      } catch {
        next.reject(new Error('bad response'))
      }
    }
    ws.onclose = () => {
      for (const q of this.queue.splice(0)) q.reject(new Error('connection closed'))
    }
  }

  static open(): Promise<EimzoClient> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(EIMZO_URL)
      const timer = setTimeout(() => {
        ws.close()
        reject(new Error('timeout'))
      }, 8000)
      ws.onopen = () => {
        clearTimeout(timer)
        resolve(new EimzoClient(ws))
      }
      ws.onerror = () => {
        clearTimeout(timer)
        reject(new Error('unreachable'))
      }
    })
  }

  call(payload: Record<string, unknown>): Promise<EimzoReply> {
    return new Promise((resolve, reject) => {
      this.queue.push({
        resolve: (r) => (r.success === false ? reject(new Error(r.reason ?? 'E-IMZO error')) : resolve(r)),
        reject,
      })
      this.ws.send(JSON.stringify(payload))
    })
  }

  close() {
    this.ws.close()
  }
}

/** alias is "cn=...,name=...,validto=2027.01.01 ..." — pick the fields shown to the user. */
function parseAlias(alias: string): { cn: string; validTo: string } {
  const fields = new Map(
    alias.split(',').map((kv) => {
      const i = kv.indexOf('=')
      return [kv.slice(0, i).trim().toLowerCase(), kv.slice(i + 1).trim()] as const
    }),
  )
  return { cn: fields.get('cn') ?? alias, validTo: (fields.get('validto') ?? '').split(' ')[0] ?? '' }
}

function toBase64Utf8(s: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(s)))
}

/** Signs the document hash with a key from the local E-IMZO app; the server verifies the PKCS#7. */
export function EimzoSigner({ documentId, sha256, apiKey, onSigned }: { documentId: string; sha256: string; apiKey: string | null; onSigned: () => void }) {
  const { t } = useI18n()
  const d = t.deals.documents
  const client = useRef<EimzoClient | null>(null)
  const [certs, setCerts] = useState<Cert[] | null>(null)
  const [selected, setSelected] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'connecting' | 'ready' | 'signing'>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => () => client.current?.close(), [])

  async function connect() {
    setError(null)
    setPhase('connecting')
    try {
      const c = await EimzoClient.open()
      client.current = c
      if (apiKey) await c.call({ name: 'apikey', arguments: [window.location.hostname, apiKey] })
      const res = await c.call({ plugin: 'pfx', name: 'list_all_certificates' })
      const list = Array.isArray(res.certificates) ? (res.certificates as Cert[]) : []
      setCerts(list)
      setPhase('ready')
    } catch {
      setError(d.eimzoNoApp)
      setPhase('idle')
    }
  }

  async function signNow() {
    const c = client.current
    const cert = certs?.[selected]
    if (!c || !cert) return
    setError(null)
    setPhase('signing')
    try {
      const loaded = await c.call({ plugin: 'pfx', name: 'load_key', arguments: [cert.disk, cert.path, cert.name, cert.alias] })
      const created = await c.call({ plugin: 'pkcs7', name: 'create_pkcs7', arguments: [toBase64Utf8(sha256), loaded.keyId, 'no'] })
      const pkcs7 = typeof created.pkcs7_64 === 'string' ? created.pkcs7_64 : ''
      const res = await signWithEimzo({ documentId, pkcs7 })
      if (!res.ok) {
        setError(res.error)
        setPhase('ready')
        return
      }
      onSigned()
    } catch (e) {
      setError(fmt(d.eimzoFailed, { message: e instanceof Error ? e.message : String(e) }))
      setPhase('ready')
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{d.eimzoIntro}</p>
      {phase === 'idle' || phase === 'connecting' ? (
        <Button variant="outline" onClick={connect} disabled={phase === 'connecting'} aria-busy={phase === 'connecting'}>
          {phase === 'connecting' ? d.eimzoConnecting : d.eimzoConnect}
        </Button>
      ) : certs && certs.length === 0 ? (
        <p role="status" className="text-sm">
          {d.eimzoNoCerts}
        </p>
      ) : (
        <>
          <Field id={`eimzo-cert-${documentId}`} label={d.eimzoCert}>
            <Select id={`eimzo-cert-${documentId}`} value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
              {(certs ?? []).map((c, i) => {
                const a = parseAlias(c.alias)
                return (
                  <option key={`${c.path}/${c.name}`} value={i}>
                    {a.cn} — {fmt(d.eimzoValidTo, { date: a.validTo })}
                  </option>
                )
              })}
            </Select>
          </Field>
          <Button onClick={signNow} disabled={phase === 'signing'} aria-busy={phase === 'signing'}>
            {phase === 'signing' ? d.eimzoSigning : d.eimzoSign}
          </Button>
        </>
      )}
      <div aria-live="polite">
        <FormError message={error} />
      </div>
    </div>
  )
}
