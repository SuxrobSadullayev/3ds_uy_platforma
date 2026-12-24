import { describe, expect, it } from 'vitest'
import { csvCell, toCsv } from '@/lib/admin/csv'

describe('csvCell', () => {
  it('neutralizes formula prefixes', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)")
    expect(csvCell('+998901234567')).toBe("'+998901234567")
    expect(csvCell('-5')).toBe("'-5")
    expect(csvCell('@cmd')).toBe("'@cmd")
    expect(csvCell('\tx')).toBe("'\tx")
  })
  it('keeps numbers numeric (negative numbers are data, not formulas)', () => {
    expect(csvCell(-5)).toBe('-5')
    expect(csvCell(1250000)).toBe('1250000')
  })
  it('quotes separators, quotes and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('l1\nl2')).toBe('"l1\nl2"')
    expect(csvCell('=a,b')).toBe('"\'=a,b"')
  })
  it('renders empty and dates', () => {
    expect(csvCell(null)).toBe('')
    expect(csvCell(undefined)).toBe('')
    expect(csvCell(new Date('2026-01-02T03:04:05.000Z'))).toBe('2026-01-02T03:04:05.000Z')
  })
})

describe('toCsv', () => {
  it('adds BOM and CRLF rows', () => {
    expect(toCsv(['a', 'b'], [[1, 'x']])).toBe('\uFEFFa,b\r\n1,x\r\n')
  })
})
