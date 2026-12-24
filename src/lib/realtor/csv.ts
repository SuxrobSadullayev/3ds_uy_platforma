// CSV export safe against spreadsheet formula injection (OWASP "CSV Injection").

export type CsvCell = string | number | null | undefined

const FORMULA_START = /^[=+\-@\t\r]/

function cell(v: CsvCell): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : ''
  // A leading quote makes Excel/Sheets treat the value as text instead of a formula.
  const text = FORMULA_START.test(v) ? `'${v}` : v
  return /[",\r\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** RFC 4180 CSV with a UTF-8 BOM so Excel shows Uzbek/Cyrillic text correctly. */
export function toCsv(header: string[], rows: CsvCell[][]): string {
  const lines = [header, ...rows].map((r) => r.map(cell).join(','))
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

/** won / (won + lost), or null when nothing is closed yet. */
export function conversionRate(won: number, lost: number): number | null {
  return won + lost > 0 ? won / (won + lost) : null
}
