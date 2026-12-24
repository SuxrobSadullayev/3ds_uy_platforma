// Deterministic assistant used when no LLM key is configured: language detection + keyword intent matching.
// Pure — unit tested in tests/unit/ai-faq.test.ts. Answer texts live in the `ai` i18n namespace.
import { cyrillicToLatin, isCyrillic, looksUzbekCyrillic, normalizeApostrophes } from './translit'

export type ChatLanguage = 'uz-latn' | 'uz-cyrl' | 'ru' | 'en'

export const FAQ_INTENTS = [
  'greeting',
  'mortgage',
  'r2o',
  'auction',
  'rent',
  'registration',
  'payments',
  'view3d',
  'valuation',
  'investor',
  'contact',
  'propertyArea',
  'propertyPrice',
] as const
export type FaqIntent = (typeof FAQ_INTENTS)[number]

// Stems matched at a word start. uz = Latin Uzbek (Cyrillic Uzbek is transliterated first), ru, en.
const KEYWORDS: Record<FaqIntent, { uz: string[]; ru: string[]; en: string[] }> = {
  greeting: { uz: ['salom', 'assalom', 'xayrli'], ru: ['привет', 'здравств', 'добр'], en: ['hello', 'hi', 'hey'] },
  mortgage: { uz: ['ipoteka', 'kredit', 'bank', "boshlang'ich to'lov"], ru: ['ипотек', 'кредит', 'банк'], en: ['mortgage', 'loan', 'bank'] },
  r2o: { uz: ['rent-to-own', 'r2o', 'ijara orqali', 'bosqichma', "ijaradan so'ng", 'egalik'], ru: ['аренда с выкуп', 'выкуп', 'r2o', 'rent-to-own'], en: ['rent-to-own', 'rent to own', 'r2o', 'lease to own'] },
  auction: { uz: ['auksion', 'auktsion', 'kim oshdi', 'savdo', 'lot', 'garov', 'taklif ber'], ru: ['аукцион', 'торг', 'лот', 'задат', 'ставк'], en: ['auction', 'bid', 'lot', 'deposit'] },
  rent: { uz: ['ijara', 'ijaraga', 'kvartirant'], ru: ['аренд', 'снять', 'сдать'], en: ['rent', 'lease', 'tenant'] },
  registration: { uz: ["ro'yxat", 'akkaunt', 'kirish', 'parol', 'hisob och', 'kyc', 'tasdiqla'], ru: ['регистр', 'аккаунт', 'войти', 'парол', 'вход'], en: ['register', 'sign up', 'signup', 'account', 'login', 'password'] },
  payments: { uz: ["to'lov", 'payme', 'click', 'escrow', 'pul', "to'la"], ru: ['оплат', 'плат', 'payme', 'click', 'эскроу'], en: ['pay', 'payment', 'escrow', 'card'] },
  view3d: { uz: ['3d', 'panorama', '360', 'virtual', 'model', 'tur'], ru: ['3d', 'панорам', '360', 'виртуальн', 'тур'], en: ['3d', 'panorama', '360', 'virtual tour', 'tour'] },
  valuation: { uz: ['baho', 'baholash', 'qiymat', 'avm', 'bozor narx'], ru: ['оцен', 'стоимост', 'рыночн'], en: ['valuation', 'estimate', 'appraisal', 'worth', 'market value'] },
  investor: { uz: ['investor', 'investitsiya', 'portfel', 'roi', 'ulush', 'fraksion', 'daromad'], ru: ['инвест', 'портфел', 'доходн', 'дол'], en: ['invest', 'portfolio', 'roi', 'fractional', 'yield', 'share'] },
  contact: { uz: ["bog'lan", 'aloqa', 'telefon', 'operator', 'rieltor', 'agent', 'yordam'], ru: ['связ', 'контакт', 'телефон', 'оператор', 'риелтор', 'агент', 'помощ'], en: ['contact', 'phone', 'call', 'support', 'realtor', 'agent', 'help'] },
  propertyArea: { uz: ['maydon', 'kvadrat', 'm2', 'm²', 'necha xona', 'xonali', 'qavat', 'katta'], ru: ['площад', 'квадрат', 'м2', 'комнат', 'этаж'], en: ['area', 'size', 'square', 'sqm', 'm2', 'rooms', 'floor', 'big'] },
  propertyPrice: { uz: ['narx', 'qancha', 'necha pul', 'turadi', 'chegirma', 'bormi'], ru: ['цен', 'сколько', 'стоит', 'скидк'], en: ['price', 'cost', 'how much', 'discount'] },
}

const UZ_MARKERS = ['qanday', 'nima', 'kerak', 'qancha', 'uy', 'bormi', 'haqida', 'uchun', 'menga', 'bilan', 'mumkin', 'salom', 'rahmat', 'qilsam', 'qayerda', 'necha', 'narxi', 'bu']
const EN_MARKERS = ['the', 'how', 'what', 'is', 'can', 'i', 'do', 'does', 'my', 'want', 'where', 'you', 'please', 'hello', 'price']

/** Lowercased, apostrophes unified, punctuation removed, Cyrillic Uzbek transliterated to Latin. */
export function normalizeQuery(text: string): string {
  return normalizeApostrophes(cyrillicToLatin(text.toLowerCase()))
    .replace(/[^\p{L}\p{N}'²\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const words = (s: string) => s.split(/\s+/).filter(Boolean)

export function detectLanguage(text: string): ChatLanguage {
  if (isCyrillic(text)) {
    if (looksUzbekCyrillic(text)) return 'uz-cyrl'
    const w = words(normalizeQuery(text))
    return w.some((x) => UZ_MARKERS.includes(x)) ? 'uz-cyrl' : 'ru'
  }
  const w = words(normalizeQuery(text))
  const uz = w.filter((x) => UZ_MARKERS.includes(x) || /^[og]'/.test(x) || x.includes("o'") || x.includes("g'")).length
  const en = w.filter((x) => EN_MARKERS.includes(x)).length
  return en > uz ? 'en' : 'uz-latn'
}

function countHits(haystack: string, stems: string[]): number {
  const padded = ` ${haystack}`
  return stems.reduce((n, stem) => n + (padded.includes(` ${stem}`) ? 1 : 0), 0)
}

/**
 * Best-matching intent, or null. Property-specific intents (area, price) only apply when the chat
 * is opened on a property page; otherwise price questions fall back to valuation.
 */
export function matchIntent(text: string, ctx: { hasProperty: boolean }): FaqIntent | null {
  const lowered = ` ${text.toLowerCase().replace(/\s+/g, ' ')}`
  const latin = normalizeQuery(text)
  let best: { intent: FaqIntent; score: number } | null = null
  for (const intent of FAQ_INTENTS) {
    const kw = KEYWORDS[intent]
    let score = countHits(latin, kw.uz) + countHits(latin, kw.en) + countHits(lowered, kw.ru)
    if (score === 0) continue
    if (intent === 'propertyArea' || intent === 'propertyPrice') {
      if (!ctx.hasProperty) continue
      score += 0.5
    }
    if (intent === 'greeting') score -= 0.5 // a greeting followed by a question answers the question
    if (!best || score > best.score) best = { intent, score }
  }
  const hits = (i: FaqIntent) => countHits(latin, KEYWORDS[i].uz) + countHits(latin, KEYWORDS[i].en) + countHits(lowered, KEYWORDS[i].ru)
  // a general "how much does a flat cost?" without a property in context is a valuation question
  if (!best && !ctx.hasProperty && hits('propertyPrice') > 0 && hits('propertyArea') === 0) return 'valuation'
  return best && best.score > 0 ? best.intent : null
}
