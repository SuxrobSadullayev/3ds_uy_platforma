import { describe, expect, it } from 'vitest'
import { amountInUzWords, numberToUzWords } from '@/lib/documents/number-words'

describe('numberToUzWords', () => {
  it.each([
    [0, 'nol'],
    [1, 'bir'],
    [4, "to'rt"],
    [10, "o'n"],
    [11, "o'n bir"],
    [19, "o'n to'qqiz"],
    [20, 'yigirma'],
    [45, 'qirq besh'],
    [90, "to'qson"],
    [100, 'bir yuz'],
    [101, 'bir yuz bir'],
    [250, 'ikki yuz ellik'],
    [999, "to'qqiz yuz to'qson to'qqiz"],
    [1000, 'bir ming'],
    [1001, 'bir ming bir'],
    [12_345, "o'n ikki ming uch yuz qirq besh"],
    [100_000, 'bir yuz ming'],
    [1_000_000, 'bir million'],
    [1_000_500, 'bir million besh yuz'],
    [1_250_000_000, 'bir milliard ikki yuz ellik million'],
    [2_000_000_001, 'ikki milliard bir'],
    [7_000_000_000_000, 'yetti trillion'],
  ])('%i -> %s', (n, words) => {
    expect(numberToUzWords(n)).toBe(words)
  })

  it('handles the largest safe integer', () => {
    expect(numberToUzWords(Number.MAX_SAFE_INTEGER)).toMatch(/^to'qqiz kvadrillion /)
  })

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])('rejects %s', (n) => {
    expect(() => numberToUzWords(n)).toThrow(RangeError)
  })

  it('appends the currency', () => {
    expect(amountInUzWords(1_250_000_000)).toBe("bir milliard ikki yuz ellik million so'm")
  })
})
