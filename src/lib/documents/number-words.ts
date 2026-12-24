const ONES = ['', 'bir', 'ikki', 'uch', "to'rt", 'besh', 'olti', 'yetti', 'sakkiz', "to'qqiz"] as const
const TENS = ['', "o'n", 'yigirma', "o'ttiz", 'qirq', 'ellik', 'oltmish', 'yetmish', 'sakson', "to'qson"] as const
const SCALES = ['', 'ming', 'million', 'milliard', 'trillion', 'kvadrillion'] as const

function triplet(n: number): string[] {
  const h = Math.floor(n / 100)
  const t = Math.floor((n % 100) / 10)
  const o = n % 10
  const out: string[] = []
  if (h > 0) out.push(ONES[h] as string, 'yuz')
  if (t > 0) out.push(TENS[t] as string)
  if (o > 0) out.push(ONES[o] as string)
  return out
}

/** 1250000000 -> "bir milliard ikki yuz ellik million". Legal style: 100 = "bir yuz", 1000 = "bir ming". */
export function numberToUzWords(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError(`numberToUzWords: expected a non-negative safe integer, got ${n}`)
  if (n === 0) return 'nol'
  const words: string[] = []
  let rest = n
  for (let scale = 0; rest > 0; scale++) {
    const chunk = rest % 1000
    if (chunk > 0) {
      const scaleWord = SCALES[scale]
      words.unshift(...triplet(chunk), ...(scaleWord ? [scaleWord] : []))
    }
    rest = Math.floor(rest / 1000)
  }
  return words.join(' ')
}

/** 1250000 -> "bir million ikki yuz ellik ming so'm" */
export function amountInUzWords(amount: number): string {
  return `${numberToUzWords(amount)} so'm`
}
