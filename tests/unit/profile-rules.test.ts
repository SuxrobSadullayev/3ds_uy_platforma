import { describe, expect, it } from 'vitest'
import { describeUserAgent, kycDocumentNumber, last4 } from '@/server/profile/rules'

describe('KYC document number', () => {
  it('normalizes and validates the AA1234567 format', () => {
    expect(kycDocumentNumber.parse(' aa 123-4567 ')).toBe('AA1234567')
    expect(kycDocumentNumber.safeParse('A1234567').success).toBe(false)
    expect(kycDocumentNumber.safeParse('AA12345678').success).toBe(false)
    expect(last4('AA1234567')).toBe('4567')
  })
})

describe('describeUserAgent', () => {
  it('recognizes common browsers and systems', () => {
    expect(describeUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36')).toEqual({ browser: 'Chrome', os: 'Windows' })
    expect(describeUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1')).toEqual({ browser: 'Safari', os: 'iOS' })
    expect(describeUserAgent('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0')).toEqual({ browser: 'Firefox', os: 'Linux' })
    expect(describeUserAgent('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 Edg/131.0')).toEqual({ browser: 'Edge', os: 'Android' })
    expect(describeUserAgent(null)).toEqual({ browser: '—', os: '—' })
  })
})
