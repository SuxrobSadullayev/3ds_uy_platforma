export type Locale = 'uz' | 'ru' | 'en'

const currencyWord: Record<Locale, string> = { uz: "so'm", ru: 'сум', en: 'UZS' }

/** 1250000000 -> "1 250 000 000 so'm" */
export function formatMoney(amount: number, locale: Locale = 'uz'): string {
  const n = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(Math.round(amount))
  return `${n.replace(/\u00a0/g, ' ')} ${currencyWord[locale]}`
}

/** 1250000000 -> "1,25 mlrd so'm" — for cards and charts */
export function formatMoneyShort(amount: number, locale: Locale = 'uz'): string {
  const units: Record<Locale, [string, string, string]> = {
    uz: ['ming', 'mln', 'mlrd'],
    ru: ['тыс.', 'млн', 'млрд'],
    en: ['K', 'M', 'B'],
  }
  const [k, m, b] = units[locale]
  const abs = Math.abs(amount)
  const fmt = (v: number) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(v)
  if (abs >= 1e9) return `${fmt(amount / 1e9)} ${b} ${currencyWord[locale]}`
  if (abs >= 1e6) return `${fmt(amount / 1e6)} ${m} ${currencyWord[locale]}`
  if (abs >= 1e3) return `${fmt(amount / 1e3)} ${k} ${currencyWord[locale]}`
  return formatMoney(amount, locale)
}

export function formatNumber(n: number, maxFractionDigits = 1): string {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: maxFractionDigits }).format(n).replace(/\u00a0/g, ' ')
}

// Fixed dd.mm.yyyy / HH:mm in Tashkent time: Intl's uz-Latn output differs between Node and browsers (hydration mismatch).
const tashkentParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function parts(d: Date | string): Record<string, string> {
  return Object.fromEntries(tashkentParts.formatToParts(new Date(d)).map((p) => [p.type, p.value]))
}

export function formatDate(d: Date | string, _locale: Locale = 'uz'): string {
  const p = parts(d)
  return `${p.day}.${p.month}.${p.year}`
}

export function formatDateTime(d: Date | string, _locale: Locale = 'uz'): string {
  const p = parts(d)
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`
}

/** "+998901234567" -> "+998 90 123 45 67" */
export function formatPhone(phone: string): string {
  const m = phone.replace(/\D/g, '').match(/^998(\d{2})(\d{3})(\d{2})(\d{2})$/)
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone
}

/** Simple {name} interpolation for dictionary strings. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`))
}
