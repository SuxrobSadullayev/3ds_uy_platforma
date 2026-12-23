import { describe, expect, it } from 'vitest'
import { safeNext } from '@/lib/auth/roles'

describe('safeNext', () => {
  it('keeps same-origin paths', () => {
    expect(safeNext('/kompaniya?tab=1#x')).toBe('/kompaniya?tab=1#x')
  })
  it.each(['//evil.com', '/\\evil.com', '/\t/evil.com', 'https://evil.com', 'evil', '/%0a/evil', '', null, undefined])('rejects %j', (v) => {
    const r = safeNext(v as string)
    expect(r === null || (r.startsWith('/') && !r.startsWith('//'))).toBe(true)
    if (v === '//evil.com' || v === '/\\evil.com' || v === '/\t/evil.com' || v === 'https://evil.com') expect(r).toBeNull()
  })
})
