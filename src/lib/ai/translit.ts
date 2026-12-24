// Uzbek Cyrillic ⇄ Latin transliteration (1995 Latin alphabet). Pure — unit tested.

const CYR_TO_LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l',
  м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch',
  ш: 'sh', щ: 'sh', ъ: "'", ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h',
}

const CYR_VOWELS = new Set('аеёиоуўэюяы')

function matchCase(src: string, out: string, nextIsUpper: boolean): string {
  if (src === src.toLowerCase()) return out
  // "Ш" in "ШАҲАР" → "SH", in "Шаҳар" → "Sh"
  return nextIsUpper || out.length === 1 ? out.toUpperCase() : out[0]!.toUpperCase() + out.slice(1)
}

const isUpperLetter = (ch: string | undefined) => !!ch && ch !== ch.toLowerCase() && ch === ch.toUpperCase()

/** "Тошкент шаҳрида уй нархи" → "Toshkent shahrida uy narxi" */
export function cyrillicToLatin(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    const lower = ch.toLowerCase()
    let lat: string | undefined
    if (lower === 'е') {
      // "е" is "ye" at word start and after vowels / hard sign, otherwise "e"
      const prev = text[i - 1]?.toLowerCase()
      lat = !prev || !/[\p{L}]/u.test(prev) || CYR_VOWELS.has(prev) || prev === 'ъ' || prev === 'ь' ? 'ye' : 'e'
    } else {
      lat = CYR_TO_LAT[lower]
    }
    out += lat === undefined ? ch : matchCase(ch, lat, isUpperLetter(text[i + 1]))
  }
  return out
}

/** Unifies the many apostrophe variants used in Uzbek Latin text ("oʻ", "o‘", "o`") to "'". */
export function normalizeApostrophes(text: string): string {
  return text.replace(/[ʻʼ`‘’´]/g, "'")
}

const LAT_DIGRAPHS: [RegExp, string][] = [
  [/o'/gi, 'ў'],
  [/g'/gi, 'ғ'],
  [/sh/gi, 'ш'],
  [/ch/gi, 'ч'],
  [/yo/gi, 'ё'],
  [/yu/gi, 'ю'],
  [/ya/gi, 'я'],
  [/ye/gi, 'е'],
  [/ck/gi, 'к'],
]

const LAT_TO_CYR: Record<string, string> = {
  a: 'а', b: 'б', c: 'к', w: 'в', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н',
  o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', x: 'х', y: 'й', z: 'з', "'": 'ъ',
}

/** "Ipoteka bo'yicha savol" → "Ипотека бўйича савол". Used to answer in the user's script. */
export function latinToCyrillic(text: string): string {
  // links and paths ("/ipoteka", "https://…", emails) must stay Latin
  return normalizeApostrophes(text)
    .split(/(\s+)/)
    .map((token) => (/[/@]/.test(token) ? token : wordsToCyrillic(token)))
    .join('')
}

function wordsToCyrillic(text: string): string {
  return text.replace(/[A-Za-z']+/g, (word) => {
    let w = word
    for (const [re, cyr] of LAT_DIGRAPHS) {
      w = w.replace(re, (m) => (m[0] === m[0]!.toUpperCase() && m[0] !== "'" ? cyr.toUpperCase() : cyr))
    }
    // word-initial "e" is "э"
    w = w.replace(/^[eE]/, (m) => (m === 'E' ? 'Э' : 'э'))
    let out = ''
    for (const ch of w) {
      const cyr = LAT_TO_CYR[ch.toLowerCase()]
      out += cyr === undefined ? ch : ch === ch.toLowerCase() ? cyr : cyr.toUpperCase()
    }
    return out
  })
}

/** True when the text is mostly Cyrillic letters. */
export function isCyrillic(text: string): boolean {
  const cyr = text.match(/[\u0400-\u04FF]/g)?.length ?? 0
  const lat = text.match(/[A-Za-z]/g)?.length ?? 0
  return cyr > lat
}

/** Uzbek-specific Cyrillic letters distinguish Uzbek from Russian. */
export function looksUzbekCyrillic(text: string): boolean {
  return /[ўқғҳЎҚҒҲ]/.test(text)
}
