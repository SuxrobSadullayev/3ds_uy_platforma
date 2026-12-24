import { describe, expect, it } from 'vitest'
import { detectLanguage, matchIntent, normalizeQuery } from '@/lib/ai/faq'

describe('detectLanguage', () => {
  it.each([
    ['Ipoteka qanday olinadi?', 'uz-latn'],
    ['Ипотека қандай олинади?', 'uz-cyrl'],
    ['Ипотека керак, нима қилиш керак', 'uz-cyrl'],
    ['Как оформить ипотеку?', 'ru'],
    ['How do I get a mortgage?', 'en'],
  ])('%s → %s', (text, lang) => {
    expect(detectLanguage(text)).toBe(lang)
  })
})

describe('matchIntent', () => {
  const none = { hasProperty: false }
  it.each([
    ['Ipoteka qanday olinadi?', 'mortgage'],
    ['Ипотека қандай олинади?', 'mortgage'],
    ['Как оформить ипотеку?', 'mortgage'],
    ['How do I get a mortgage?', 'mortgage'],
    ['Rent-to-own nima?', 'r2o'],
    ['ijara orqali sotib olish', 'r2o'],
    ['Auktsionda qanday ishtirok etaman?', 'auction'],
    ['Аукционда закалат', 'auction'],
    ["Ro'yxatdan qanday o'taman?", 'registration'],
    ["Roʻyxatdan oʻtish", 'registration'],
    ["To'lov qanday qilinadi? Payme bormi", 'payments'],
    ['3D ko\'rinish qanday ishlaydi', 'view3d'],
    ['Operator bilan bog\'lanish', 'contact'],
    ['Salom', 'greeting'],
    ['Salom, ipoteka haqida', 'mortgage'],
    ['Uy narxini baholash', 'valuation'],
    ['uy narxi qancha?', 'valuation'],
  ])('%s → %s', (text, intent) => {
    expect(matchIntent(text, none)).toBe(intent)
  })

  it('property questions need a property context', () => {
    expect(matchIntent('Bu uyning maydoni qancha?', { hasProperty: true })).toBe('propertyArea')
    expect(matchIntent('Бу уйнинг майдони қанча?', { hasProperty: true })).toBe('propertyArea')
    expect(matchIntent('Narxi bormi?', { hasProperty: true })).toBe('propertyPrice')
    expect(matchIntent('Сколько стоит?', { hasProperty: true })).toBe('propertyPrice')
    expect(matchIntent('Bu uyning maydoni qancha?', none)).toBeNull()
  })

  it('returns null for unrelated text', () => {
    expect(matchIntent('ob-havo yaxshi', none)).toBeNull()
    expect(matchIntent('', none)).toBeNull()
  })

  it('normalizes queries', () => {
    expect(normalizeQuery('  Ўзбекистон!!  Uy? ')).toBe("o'zbekiston uy")
  })
})
