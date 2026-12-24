export type CsvValue = string | number | boolean | Date | null | undefined

/**
 * One CSV cell, RFC 4180 quoted. Cells starting with = + - @ (or tab/CR) get a leading ' so
 * spreadsheet apps never evaluate them as formulas (CSV injection).
 */
export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return ''
  let s = value instanceof Date ? value.toISOString() : String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Header + rows → CSV text with CRLF line endings and a UTF-8 BOM so Excel detects the encoding. */
export function toCsv(header: readonly string[], rows: readonly (readonly CsvValue[])[]): string {
  return '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
