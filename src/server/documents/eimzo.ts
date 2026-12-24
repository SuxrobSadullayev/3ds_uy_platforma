import 'server-only'
import { z } from 'zod'

/**
 * E-IMZO adapter. The browser signs with the user's key through the local E-IMZO app
 * (wss://127.0.0.1:64443/service/cryptapi); the server verifies the attached PKCS#7 with an
 * E-IMZO server (https://github.com/qo0p/e-imzo-doc) at EIMZO_SERVER_URL.
 */

export function eimzoServerUrl(): string | null {
  const url = process.env.EIMZO_SERVER_URL?.trim()
  return url ? url.replace(/\/+$/, '') : null
}

/** API key the local E-IMZO app needs for this domain (issued by e-imzo.uz); optional on localhost. */
export function eimzoApiKey(): string | null {
  return process.env.EIMZO_API_KEY?.trim() || null
}

const responseSchema = z.object({
  status: z.number(),
  message: z.string().optional(),
  pkcs7Info: z
    .object({
      documentBase64: z.string().optional(),
      signers: z
        .array(
          z.object({
            verified: z.boolean().optional(),
            certificateVerified: z.boolean().optional(),
            certificate: z.array(z.object({ serialNumber: z.string().optional(), subjectName: z.string().optional() })).optional(),
          }),
        )
        .default([]),
    })
    .optional(),
})

export type EimzoVerification =
  | { ok: true; subjectName: string; serialNumber: string }
  | { ok: false; reason: 'not_configured' | 'unreachable' | 'invalid_signature' | 'content_mismatch' }

/** Verifies an attached PKCS#7 signature and checks that it signs exactly `expectedContent`. */
export async function verifyAttachedPkcs7(pkcs7Base64: string, expectedContent: string, clientIp: string | null): Promise<EimzoVerification> {
  const base = eimzoServerUrl()
  if (!base) return { ok: false, reason: 'not_configured' }
  let json: unknown
  try {
    const res = await fetch(`${base}/backend/pkcs7/verify/attached`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', ...(clientIp ? { 'X-Real-IP': clientIp } : {}) },
      body: pkcs7Base64,
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) {
      console.error('[eimzo] verify HTTP', res.status)
      return { ok: false, reason: 'unreachable' }
    }
    json = await res.json()
  } catch (err) {
    console.error('[eimzo] verify request failed', err)
    return { ok: false, reason: 'unreachable' }
  }
  const parsed = responseSchema.safeParse(json)
  if (!parsed.success || parsed.data.status !== 1 || !parsed.data.pkcs7Info) return { ok: false, reason: 'invalid_signature' }
  const info = parsed.data.pkcs7Info
  const signer = info.signers[0]
  if (!signer || info.signers.some((s) => s.verified !== true || s.certificateVerified !== true)) return { ok: false, reason: 'invalid_signature' }
  const content = info.documentBase64 ? Buffer.from(info.documentBase64, 'base64').toString('utf8') : ''
  if (content !== expectedContent) return { ok: false, reason: 'content_mismatch' }
  const cert = signer.certificate?.[0]
  return { ok: true, subjectName: cert?.subjectName ?? '', serialNumber: cert?.serialNumber ?? '' }
}
