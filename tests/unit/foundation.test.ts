import { describe, expect, it } from 'vitest'
import { base32Decode, base32Encode, generateTotpSecret, totpAt, verifyTotp } from '@/lib/auth/totp'
import { decrypt, encrypt, sign, unsign } from '@/lib/crypto'
import { fmt, formatDate, formatDateTime, formatMoney, formatMoneyShort, formatPhone } from '@/lib/format'
import { moneyInput, password, uzPhone } from '@/lib/validation/common'
import { sniffMatches, validateUpload } from '@/lib/services/storage'

describe('totp (RFC 6238 test vectors, SHA-1)', () => {
  // RFC 6238 appendix B secret "12345678901234567890", 8-digit codes truncated to 6
  const secret = base32Encode(Buffer.from('12345678901234567890'))
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1234567890, '005924'],
    [2000000000, '279037'],
  ])('t=%i → %s', (t, code) => {
    expect(totpAt(secret, t * 1000)).toBe(code)
  })
  it('accepts ±1 step and rejects others', () => {
    const s = generateTotpSecret()
    const now = 1_700_000_000_000
    expect(verifyTotp(s, totpAt(s, now - 30_000), now)).toBe(true)
    expect(verifyTotp(s, totpAt(s, now + 30_000), now)).toBe(true)
    expect(verifyTotp(s, totpAt(s, now + 90_000), now)).toBe(false)
    expect(verifyTotp(s, 'abcdef', now)).toBe(false)
  })
  it('base32 round-trips', () => {
    const buf = Buffer.from([0, 1, 2, 250, 255, 7])
    expect(base32Decode(base32Encode(buf)).equals(buf)).toBe(true)
  })
})

describe('crypto', () => {
  it('encrypts with AES-GCM and detects tampering', () => {
    const c = encrypt('AA1234567')
    expect(c).not.toContain('AA1234567')
    expect(decrypt(c)).toBe('AA1234567')
    const [iv, tag, ct] = c.split('.')
    const flipped = `${iv}.${tag}.${ct?.startsWith('A') ? `B${ct.slice(1)}` : `A${ct?.slice(1)}`}`
    expect(() => decrypt(flipped)).toThrow()
  })
  it('signs and rejects forged values', () => {
    const s = sign('media/a.png|123')
    expect(unsign(s)).toBe('media/a.png|123')
    expect(unsign(s.replace('123', '999'))).toBeNull()
    expect(unsign('nodot')).toBeNull()
  })
})

describe('format', () => {
  it('formats money in so\'m', () => {
    expect(formatMoney(1250000000)).toBe("1 250 000 000 so'm")
    expect(formatMoneyShort(1250000000)).toBe("1,25 mlrd so'm")
    expect(formatMoneyShort(850000, 'en')).toBe('850 K UZS')
  })
  it('formats dates in Tashkent time, same output everywhere', () => {
    expect(formatDate('2026-12-31T20:30:00Z')).toBe('01.01.2027')
    expect(formatDateTime('2026-12-24T04:05:00Z', 'ru')).toBe('24.12.2026 09:05')
  })
  it('formats phones and interpolates', () => {
    expect(formatPhone('+998901234567')).toBe('+998 90 123 45 67')
    expect(fmt('{n} ta mulk', { n: 3 })).toBe('3 ta mulk')
  })
})

describe('validation', () => {
  it('normalizes Uzbek phone numbers', () => {
    expect(uzPhone.parse('90 123-45-67')).toBe('+998901234567')
    expect(uzPhone.parse('998901234567')).toBe('+998901234567')
    expect(uzPhone.safeParse('+7 900 123 45 67').success).toBe(false)
  })
  it('enforces password policy', () => {
    expect(password.safeParse('short1').success).toBe(false)
    expect(password.safeParse('onlyletterslong').success).toBe(false)
    expect(password.safeParse('GoodPass2026').success).toBe(true)
  })
  it('parses money with spaces', () => {
    expect(moneyInput.parse('1 250 000')).toBe(1250000)
    expect(moneyInput.safeParse('12.5').success).toBe(false)
  })
})

describe('uploads', () => {
  it('validates type and size', () => {
    expect(validateUpload('image', 'image/png', 1000)).toBeNull()
    expect(validateUpload('image', 'image/gif', 1000)).not.toBeNull()
    expect(validateUpload('image', 'image/png', 21 * 1024 * 1024)).not.toBeNull()
    expect(validateUpload('model3d', 'model/gltf-binary', 150 * 1024 * 1024)).toBeNull()
  })
  it('sniffs magic bytes', () => {
    expect(sniffMatches('image/png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]))).toBe(true)
    expect(sniffMatches('image/png', new Uint8Array([0xff, 0xd8, 0xff, 0]))).toBe(false)
    expect(sniffMatches('model/gltf-binary', new TextEncoder().encode('glTF....'))).toBe(true)
    expect(sniffMatches('application/pdf', new TextEncoder().encode('<html>'))).toBe(false)
  })
})

describe('outer() for correlated subqueries', () => {
  it('always renders a table-qualified column', async () => {
    const { PgDialect } = await import('drizzle-orm/pg-core')
    const { organizations } = await import('@/lib/db/schema')
    const { outer } = await import('@/lib/db/sql')
    expect(new PgDialect().sqlToQuery(outer(organizations.id)).sql).toBe('"organizations"."id"')
  })
})
