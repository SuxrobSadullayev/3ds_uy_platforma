import 'server-only'
import { and, desc, eq, gte, ilike, inArray, lte, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/lib/db'
import { propertyType, dealType } from '@/lib/db/schema'
import { detectLanguage, matchIntent } from '@/lib/ai/faq'
import { latinToCyrillic } from '@/lib/ai/translit'
import { fmt, formatMoney, formatNumber, type Locale } from '@/lib/format'
import { dictionaries } from '@/lib/i18n/dictionaries'
import { estimateForProperty } from '@/server/avm/service'

const p = schema.properties

export type PropertyFacts = {
  id: string
  title: string
  type: string
  dealType: string
  status: string
  region: string
  district: string
  address: string
  areaM2: number
  rooms: number
  floor: number | null
  totalFloors: number | null
  yearBuilt: number | null
  price: number
  mortgageAvailable: boolean
  r2oEnabled: boolean
  r2oMonthlyPayment: number | null
  discountPercent: number | null
  url: string
}

/** Public facts of a published (active or sold) property; null for drafts/pending/unknown ids. */
export async function getPropertyFacts(id: string): Promise<PropertyFacts | null> {
  const [row] = await getDb()
    .select()
    .from(p)
    .where(and(eq(p.id, id), inArray(p.status, ['active', 'sold'])))
    .limit(1)
  if (!row) return null
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    dealType: row.dealType,
    status: row.status,
    region: row.region,
    district: row.district,
    address: row.address,
    areaM2: row.areaM2,
    rooms: row.rooms,
    floor: row.floor,
    totalFloors: row.totalFloors,
    yearBuilt: row.yearBuilt,
    price: row.price,
    mortgageAvailable: row.mortgageAvailable,
    r2oEnabled: row.r2oEnabled,
    r2oMonthlyPayment: row.r2oMonthlyPayment,
    discountPercent: row.discountUntil && row.discountUntil > new Date() ? row.discountPercent : null,
    url: `/mulklar/${row.id}`,
  }
}

export const searchInput = z.object({
  query: z.string().max(100).optional().describe("Sarlavhada qidiriladigan so'z, masalan 'Chilonzor' yoki 'yangi bino'"),
  dealType: z.enum(dealType.enumValues).optional().describe('sale = sotuv, rent = ijara'),
  type: z.enum(propertyType.enumValues).optional(),
  region: z.string().max(80).optional().describe("Viloyat, masalan 'Toshkent shahri'"),
  district: z.string().max(80).optional(),
  minPrice: z.number().int().min(0).optional().describe("so'mda"),
  maxPrice: z.number().int().min(0).optional().describe("so'mda"),
  rooms: z.number().int().min(0).max(50).optional(),
  limit: z.number().int().min(1).max(5).optional(),
})

const likeEscape = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`

/** Active catalog listings matching the filters (max 5), newest first. */
export async function searchProperties(input: z.infer<typeof searchInput>) {
  const where: SQL[] = [eq(p.status, 'active')]
  if (input.dealType) where.push(eq(p.dealType, input.dealType))
  if (input.type) where.push(eq(p.type, input.type))
  if (input.region) where.push(ilike(p.region, likeEscape(input.region)))
  if (input.district) where.push(ilike(p.district, likeEscape(input.district)))
  if (input.minPrice !== undefined) where.push(gte(p.price, input.minPrice))
  if (input.maxPrice !== undefined) where.push(lte(p.price, input.maxPrice))
  if (input.rooms !== undefined) where.push(eq(p.rooms, input.rooms))
  if (input.query) where.push(ilike(p.title, likeEscape(input.query)))
  const rows = await getDb()
    .select({ id: p.id, title: p.title, type: p.type, dealType: p.dealType, price: p.price, areaM2: p.areaM2, rooms: p.rooms, region: p.region, district: p.district })
    .from(p)
    .where(and(...where))
    .orderBy(desc(p.publishedAt), desc(p.createdAt))
    .limit(input.limit ?? 5)
  return rows.map((r) => ({ ...r, url: `/mulklar/${r.id}` }))
}

/** AVM valuation of a published property, in a compact form for the model. */
export async function estimatePropertyPrice(propertyId: string) {
  const facts = await getPropertyFacts(propertyId)
  if (!facts) return { ok: false as const, reason: 'property_not_found' }
  const r = await estimateForProperty(propertyId)
  return r.ok
    ? { ok: true as const, estimate: r.estimate, low: r.low, high: r.high, pricePerM2: r.pricePerM2, confidence: r.confidence, listedPrice: facts.price }
    : { ok: false as const, reason: 'not_enough_data' }
}

export function systemPrompt(property: PropertyFacts | null): string {
  return [
    "Sen 3D MULK — O'zbekistonning 3D ko'chmas mulk platformasining AI yordamchisisan.",
    "Foydalanuvchi qaysi tilda va qaysi alifboda yozsa (o'zbek lotin, o'zbek kirill, rus, ingliz), aynan shu tilda va alifboda javob ber.",
    'Javoblar qisqa, aniq va oddiy matnda bo\'lsin (markdown ishlatma). Sahifalarga havolani nisbiy yo\'l bilan yoz, masalan /ipoteka.',
    "Mulk haqidagi faktlarni (narx, maydon, manzil va h.k.) HECH QACHON o'ylab topma: faqat vositalar (searchProperties, getProperty, estimatePrice) qaytargan yoki quyida berilgan ma'lumotdan foydalan. Ma'lumot bo'lmasa, buni ochiq ayt.",
    "Narxlar so'mda. Taxminiy baho (estimatePrice) rasmiy baholash emasligini eslat.",
    'Murakkab, huquqiy yoki soliq masalalarida rieltor yoki yuristga yo\'naltir: /boglanish yoki /mulklar dagi mulk sahifasidan agentga yozish.',
    '',
    "Platforma bo'yicha qo'llanma:",
    "- Katalog: /mulklar (sotuv va ijara, filtrlar, 3D model va 360° panorama mulk sahifasida).",
    "- Ipoteka: mulk sahifasidagi \"Ipoteka\" tugmasi yoki /ipoteka; hamkor banklar stavka, muddat, boshlang'ich to'lovni ko'rsatadi; ariza onlayn, bank qarori kabinetga keladi.",
    "- Ijara: katalogda \"Ijara\" filtri; egasiga platformada yozish yoki ko'rish uchrashuvini belgilash; shartnoma platformada e-imzo bilan.",
    "- E-auktsion: /auktsion; ro'yxatdan o'tish, garov puli (Payme/Click), taklif berish; oxirgi daqiqadagi taklif vaqtni uzaytiradi; g'olib muddatda to'laydi, boshqalarga garov qaytadi.",
    "- Rent-to-Own: /rent-to-own; oylik to'lovning kelishilgan qismi narxga hisoblanadi, narx qotiriladi, muddat oxirida qoldiqni to'lab egalik rasmiylashtiriladi.",
    "- To'lovlar: Payme, Click; bitim summasi escrowda turadi va ikki tomon imzolagach sotuvchiga o'tadi.",
    "- Narx baholash: /narx-baholash (o'xshash mulklar asosida taxminiy oraliq).",
    "- Ro'yxatdan o'tish: /royxatdan-otish (xaridor, investor, rieltor, kompaniya, bank); 2FA profil sozlamalarida.",
    "- Investor kabineti: portfel, bozor tahlili, ROI kalkulyator, AI Kuzatuvchi, fraksional mulk.",
    '',
    property
      ? `Foydalanuvchi hozir ushbu mulk sahifasida (ma'lumotlar bazadan): ${JSON.stringify(property)}`
      : 'Foydalanuvchi hozir aniq bir mulk sahifasida emas.',
  ].join('\n')
}

/** Deterministic answer used without an LLM key: FAQ intent → localized text, in the user's script. */
export function fallbackAnswer(text: string, property: PropertyFacts | null): string {
  const lang = detectLanguage(text)
  const locale: Locale = lang === 'ru' ? 'ru' : lang === 'en' ? 'en' : 'uz'
  const f = dictionaries[locale].ai.faq
  const intent = matchIntent(text, { hasProperty: property !== null })
  let answer: string
  if (intent === 'propertyArea' && property) {
    answer = fmt(f.propertyArea, {
      title: property.title,
      area: formatNumber(property.areaM2),
      rooms: property.rooms,
      floor: property.floor != null ? fmt(f.propertyFloor, { floor: property.floor }) : '',
    })
  } else if (intent === 'propertyPrice' && property) {
    answer = fmt(f.propertyPrice, {
      title: property.title,
      price: formatMoney(property.price, locale),
      mortgage: property.mortgageAvailable ? f.propertyMortgage : '',
      r2o: property.r2oEnabled ? f.propertyR2o : '',
    })
  } else {
    answer = intent && intent !== 'propertyArea' && intent !== 'propertyPrice' ? f[intent] : f.unknown
  }
  return lang === 'uz-cyrl' ? latinToCyrillic(answer) : answer
}
