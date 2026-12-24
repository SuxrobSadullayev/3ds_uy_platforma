import { describe, expect, it } from 'vitest'
import { cyrillicToLatin, isCyrillic, latinToCyrillic, normalizeApostrophes } from '@/lib/ai/translit'

describe('cyrillicToLatin', () => {
  it.each([
    ['Тошкент шаҳрида уй нархи қанча?', "Toshkent shahrida uy narxi qancha?"],
    ['Ўзбекистон', "O'zbekiston"],
    ['ғишт', "g'isht"],
    ['ер', 'yer'],
    ['келди', 'keldi'],
    ['ЯНГИ УЙ', 'YANGI UY'],
    ['Чорсу', 'Chorsu'],
    ["маъно", "ma'no"],
    ['ипотека 3D', 'ipoteka 3D'],
  ])('%s → %s', (src, expected) => {
    expect(cyrillicToLatin(src)).toBe(expected)
  })
})

describe('latinToCyrillic', () => {
  it.each([
    ["O'zbekiston", 'Ўзбекистон'],
    ["Ipoteka bo'yicha savol", 'Ипотека бўйича савол'],
    ['shahar', 'шаҳар'],
    ['yangi uy', 'янги уй'],
    ['ekran', 'экран'],
    ['Payme yoki Click', 'Пайме ёки Клик'],
    ["ma'no", 'маъно'],
  ])('%s → %s', (src, expected) => {
    expect(latinToCyrillic(src)).toBe(expected)
  })
  it('keeps paths and links in Latin', () => {
    expect(latinToCyrillic("Batafsil: /ipoteka sahifasi")).toBe('Батафсил: /ipoteka саҳифаси')
  })
  it('round-trips common words', () => {
    const s = "Toshkent shahrida yangi uy qancha turadi"
    expect(cyrillicToLatin(latinToCyrillic(s))).toBe(s)
  })
})

describe('helpers', () => {
  it('normalizes apostrophes', () => {
    expect(normalizeApostrophes('oʻgʼ`‘’')).toBe("o'g''''")
  })
  it('detects script', () => {
    expect(isCyrillic('Салом dunyo кенг')).toBe(true)
    expect(isCyrillic('Salom дунё world')).toBe(false)
  })
})
