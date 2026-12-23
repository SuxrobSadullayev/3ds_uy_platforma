import 'server-only'
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { env } from '@/lib/env'

function key(purpose: string): Buffer {
  // Derive a separate 256-bit key per purpose from AUTH_SECRET.
  return createHmac('sha256', env().AUTH_SECRET).update(`3dmulk:${purpose}`).digest()
}

/** AES-256-GCM. Output: base64url(iv).base64url(tag).base64url(ciphertext) */
export function encrypt(plaintext: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key('encryption'), iv)
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), ct].map((b) => b.toString('base64url')).join('.')
}

export function decrypt(payload: string): string {
  const [iv, tag, ct] = payload.split('.').map((p) => Buffer.from(p, 'base64url'))
  if (!iv || !tag || !ct) throw new Error('Malformed encrypted payload')
  const decipher = createDecipheriv('aes-256-gcm', key('encryption'), iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8')
}

export function sha256(input: string | Buffer): string {
  return createHash('sha256').update(input).digest('hex')
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

/** HMAC-signed short-lived token, e.g. for signed upload/download URLs */
export function sign(value: string): string {
  return `${value}.${createHmac('sha256', key('signing')).update(value).digest('base64url')}`
}

export function unsign(signed: string): string | null {
  const i = signed.lastIndexOf('.')
  if (i < 1) return null
  const value = signed.slice(0, i)
  const expected = Buffer.from(sign(value))
  const actual = Buffer.from(signed)
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? value : null
}
