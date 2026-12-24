import { describe, expect, it } from 'vitest'
import { countsByKey, escapeLike, fillDaily, maskTail, parsePage, percent, tempPassword } from '@/lib/admin/shape'

describe('shaping helpers', () => {
  it('fillDaily fills gaps and keeps key order', () => {
    expect(fillDaily(['a', 'b', 'c'], [{ day: 'c', value: 2 }, { day: 'a', value: 1 }, { day: 'z', value: 9 }])).toEqual([
      { day: 'a', value: 1 },
      { day: 'b', value: 0 },
      { day: 'c', value: 2 },
    ])
  })
  it('countsByKey', () => {
    expect(countsByKey(['x', 'y'] as const, [{ key: 'y', value: 3 }, { key: 'q', value: 1 }])).toEqual({ x: 0, y: 3 })
  })
  it('percent', () => {
    expect(percent(1, 3)).toBe(33.3)
    expect(percent(5, 0)).toBe(0)
  })
  it('escapeLike', () => {
    expect(escapeLike('50%_a\\b')).toBe('50\\%\\_a\\\\b')
  })
  it('maskTail', () => {
    expect(maskTail('4567')).toBe('•••••4567')
  })
  it('parsePage', () => {
    expect(parsePage(undefined)).toBe(1)
    expect(parsePage('3')).toBe(3)
    expect(parsePage('-1')).toBe(1)
    expect(parsePage('2.5')).toBe(1)
    expect(parsePage(['4'])).toBe(4)
    expect(parsePage('99999999')).toBe(10_000)
  })
  it('tempPassword always has letters and digits', () => {
    let seed = 1
    const rnd = (n: number) => {
      seed = (seed * 16807) % 2147483647
      return seed % n
    }
    for (let i = 0; i < 200; i++) {
      const p = tempPassword(rnd)
      expect(p).toHaveLength(16)
      expect(p).toMatch(/[a-zA-Z]/)
      expect(p).toMatch(/\d/)
    }
    expect(tempPassword(() => 0)).toMatch(/^(?=.*[a-zA-Z])(?=.*\d).{16}$/)
  })
})

describe('query param pickers', async () => {
  const { pickEnum, pickString } = await import('@/lib/admin/shape')
  it('pickString trims, caps and drops empty', () => {
    expect(pickString('  a ')).toBe('a')
    expect(pickString('   ')).toBeUndefined()
    expect(pickString(['x', 'y'])).toBe('x')
    expect(pickString('abcdef', 3)).toBe('abc')
  })
  it('pickEnum', () => {
    expect(pickEnum('buyer', ['buyer', 'bank'] as const)).toBe('buyer')
    expect(pickEnum('root', ['buyer'] as const)).toBeUndefined()
  })
})
