import { LOCATIONS, type LocationKey } from './locations'
import { jitterCoord, roundPrice, type Rng } from './random'

export type OwnerKey = 'company1' | 'company2' | 'company3' | 'realtor' | 'investor' | 'state'
type PType = 'apartment' | 'house' | 'office' | 'shop' | 'warehouse' | 'under_construction' | 'state'
type Deal = 'sale' | 'rent'
type Status = 'pending' | 'active' | 'sold'
type Flag = 'featured' | 'mortgage' | 'r2o' | 'discount' | 'installment'

type Plan = { type: PType; deal: Deal; loc: LocationKey; owner: OwnerKey; status?: Status; flags?: Flag[] }

// Hand-picked mix: mostly active sale apartments, plus rent, commercial, new builds and state lots.
const PLAN: readonly Plan[] = [
  { type: 'apartment', deal: 'sale', loc: 'yunusobod', owner: 'company1', flags: ['featured', 'mortgage'] },
  { type: 'apartment', deal: 'sale', loc: 'yunusobod', owner: 'company1', flags: ['r2o'] },
  { type: 'apartment', deal: 'sale', loc: 'mirzoUlugbek', owner: 'company1', flags: ['featured', 'discount'] },
  { type: 'apartment', deal: 'sale', loc: 'mirzoUlugbek', owner: 'company2', flags: ['mortgage'] },
  { type: 'apartment', deal: 'sale', loc: 'chilonzor', owner: 'company2', status: 'pending' },
  { type: 'apartment', deal: 'sale', loc: 'chilonzor', owner: 'realtor' },
  { type: 'apartment', deal: 'sale', loc: 'yakkasaroy', owner: 'company2', flags: ['featured', 'mortgage'] },
  { type: 'apartment', deal: 'sale', loc: 'shayxontohur', owner: 'realtor', status: 'sold' },
  { type: 'apartment', deal: 'sale', loc: 'mirobod', owner: 'company1', flags: ['mortgage', 'discount'] },
  { type: 'apartment', deal: 'sale', loc: 'sergeli', owner: 'company3', flags: ['r2o', 'mortgage'] },
  { type: 'apartment', deal: 'sale', loc: 'yashnobod', owner: 'company3' },
  { type: 'apartment', deal: 'sale', loc: 'olmazor', owner: 'realtor', status: 'pending' },
  { type: 'apartment', deal: 'sale', loc: 'uchtepa', owner: 'company3', flags: ['r2o'] },
  { type: 'apartment', deal: 'sale', loc: 'yangihayot', owner: 'company3', flags: ['mortgage', 'installment'] },
  { type: 'apartment', deal: 'sale', loc: 'bektemir', owner: 'realtor' },
  { type: 'apartment', deal: 'rent', loc: 'yunusobod', owner: 'realtor' },
  { type: 'apartment', deal: 'rent', loc: 'mirobod', owner: 'realtor', flags: ['featured'] },
  { type: 'apartment', deal: 'rent', loc: 'chilonzor', owner: 'investor' },
  { type: 'apartment', deal: 'sale', loc: 'samarqand', owner: 'company3', flags: ['mortgage'] },
  { type: 'apartment', deal: 'sale', loc: 'buxoro', owner: 'company3', flags: ['r2o'] },
  { type: 'house', deal: 'sale', loc: 'mirzoUlugbek', owner: 'realtor' },
  { type: 'house', deal: 'sale', loc: 'yakkasaroy', owner: 'realtor', flags: ['featured'] },
  { type: 'house', deal: 'sale', loc: 'olmazor', owner: 'investor', flags: ['discount'] },
  { type: 'house', deal: 'sale', loc: 'samarqand', owner: 'realtor', status: 'sold' },
  { type: 'house', deal: 'sale', loc: 'buxoro', owner: 'realtor' },
  { type: 'office', deal: 'sale', loc: 'mirobod', owner: 'company1' },
  { type: 'office', deal: 'rent', loc: 'yunusobod', owner: 'company1' },
  { type: 'office', deal: 'rent', loc: 'shayxontohur', owner: 'company2', status: 'pending' },
  { type: 'shop', deal: 'sale', loc: 'chilonzor', owner: 'realtor' },
  { type: 'shop', deal: 'rent', loc: 'yakkasaroy', owner: 'company2' },
  { type: 'warehouse', deal: 'sale', loc: 'bektemir', owner: 'company2' },
  { type: 'warehouse', deal: 'rent', loc: 'sergeli', owner: 'realtor' },
  { type: 'under_construction', deal: 'sale', loc: 'yunusobod', owner: 'company1', flags: ['featured', 'r2o', 'mortgage', 'installment'] },
  { type: 'under_construction', deal: 'sale', loc: 'mirzoUlugbek', owner: 'company2', flags: ['mortgage', 'installment'] },
  { type: 'under_construction', deal: 'sale', loc: 'yangihayot', owner: 'company3', flags: ['installment'] },
  { type: 'under_construction', deal: 'sale', loc: 'uchtepa', owner: 'company3', status: 'pending' },
  { type: 'state', deal: 'sale', loc: 'mirobod', owner: 'state' },
  { type: 'state', deal: 'sale', loc: 'chilonzor', owner: 'state' },
  { type: 'state', deal: 'sale', loc: 'samarqand', owner: 'state' },
  { type: 'state', deal: 'sale', loc: 'yashnobod', owner: 'state' },
]

export type PropertySeed = {
  key: number
  owner: OwnerKey
  type: PType
  dealType: Deal
  status: Status
  title: string
  description: string
  region: string
  district: string
  address: string
  lat: number
  lng: number
  cadastralNumber: string
  areaM2: number
  rooms: number
  floor: number | null
  totalFloors: number | null
  yearBuilt: number | null
  price: number
  mortgageAvailable: boolean
  installmentMonths: number | null
  discountPercent: number | null
  discountUntil: Date | null
  constructionStage: string | null
  constructionPercent: number | null
  r2oEnabled: boolean
  r2oMonthlyPayment: number | null
  r2oMinMonths: number | null
  r2oPriceLockUntil: string | null
  r2oBuybackTerms: string | null
  featuredUntil: Date | null
  viewsCount: number
  publishedAt: Date | null
  createdAt: Date
  /** bundled image numbers 1..6 */
  images: number[]
}

const DAY = 86_400_000
const STAGES: readonly [string, number, number][] = [
  ['Poydevor ishlari', 10, 20],
  ['Karkas qurilishi', 30, 55],
  ['Devor va tom yopish', 60, 75],
  ['Pardozlash ishlari', 80, 92],
]
const STATE_LOTS = [
  "Sobiq ma'muriy bino",
  'Foydalanilmayotgan maktabgacha ta’lim binosi',
  'Davlat ulushidagi savdo majmuasi',
  'Sobiq ishlab chiqarish binosi',
]

function sizeFor(type: PType, rng: Rng): { area: number; rooms: number } {
  switch (type) {
    case 'apartment':
    case 'under_construction': {
      const rooms = rng.int(1, 4)
      return { area: rooms * rng.int(20, 27) + rng.int(12, 22), rooms }
    }
    case 'house':
      return { area: rng.int(160, 360), rooms: rng.int(4, 8) }
    case 'office':
      return { area: rng.int(70, 380), rooms: rng.int(2, 10) }
    case 'shop':
      return { area: rng.int(40, 160), rooms: rng.int(1, 3) }
    case 'warehouse':
      return { area: rng.int(500, 2200), rooms: rng.int(1, 4) }
    case 'state':
      return { area: rng.int(250, 1400), rooms: rng.int(6, 24) }
  }
}

/** Price in so'm: sale price, or monthly rent for rent deals. */
export function priceFor(type: PType, deal: Deal, areaM2: number, perM2: number, rng: Rng): number {
  if (deal === 'rent') {
    const monthlyPerM2: Record<PType, [number, number]> = {
      apartment: [95_000, 160_000],
      house: [60_000, 110_000],
      office: [170_000, 260_000],
      shop: [200_000, 320_000],
      warehouse: [40_000, 65_000],
      under_construction: [95_000, 160_000],
      state: [60_000, 120_000],
    }
    const [lo, hi] = monthlyPerM2[type]
    return roundPrice(areaM2 * rng.float(lo, hi), 100_000)
  }
  const factor: Record<PType, [number, number]> = {
    apartment: [1, 1],
    house: [0.85, 1.05],
    office: [1.2, 1.4],
    shop: [1.4, 1.7],
    warehouse: [0.3, 0.4],
    under_construction: [0.8, 0.88],
    state: [0.55, 0.75],
  }
  const [lo, hi] = factor[type]
  return roundPrice(areaM2 * perM2 * rng.float(lo, hi))
}

function titleFor(type: PType, deal: Deal, rooms: number, area: number, district: string, stateIdx: number): string {
  const place = district.replace(/ (tumani|shahri)$/, '')
  const forRent = deal === 'rent' ? ' ijaraga' : ''
  switch (type) {
    case 'apartment':
      return `${rooms} xonali kvartira${forRent}, ${place}`
    case 'house':
      return `${rooms} xonali hovli uy, ${place}`
    case 'office':
      return `Ofis${forRent} ${Math.round(area)} m², ${place}`
    case 'shop':
      return `Do'kon${forRent} ${Math.round(area)} m², ${place}`
    case 'warehouse':
      return `Ombor${forRent} ${Math.round(area)} m², ${place}`
    case 'under_construction':
      return `Yangi qurilish: ${rooms} xonali kvartira, ${place}`
    case 'state':
      return `${STATE_LOTS[stateIdx % STATE_LOTS.length]}, ${place}`
  }
}

function descriptionFor(type: PType, deal: Deal, district: string, rng: Rng): string {
  const near = rng.pick([
    'Yaqin atrofda maktab, bog‘cha va oilaviy poliklinika bor.',
    'Metro bekatigacha 7–10 daqiqa piyoda.',
    "Yonida supermarket, park va jamoat transporti bekatlari joylashgan.",
    'Hovlida bolalar maydonchasi va yopiq avtoturargoh mavjud.',
  ])
  const base: Record<PType, string> = {
    apartment: rng.pick([
      'Yevro ta’mirli, yorug‘ va issiq kvartira. Oshxona mebeli va maishiy texnika qoladi.',
      'Ta’mir qilingan, plastik derazalar, avtonom isitish (kombi kotel), konditsioner o‘rnatilgan.',
      'Yangi uyda, sifatli pardozlangan. Balkon oynalangan, xonalar alohida.',
    ]),
    house: rng.pick([
      'Pishiq g‘ishtdan qurilgan hovli uy. Yer maydoni 5–8 sotix, mevali daraxtlar, garaj bor.',
      'Ikki qavatli zamonaviy hovli. Gaz, suv, kanalizatsiya ulangan, hujjatlari tayyor.',
    ]),
    office: 'Biznes markazda zamonaviy ofis: qabulxona, majlislar xonasi, optik internet, 24/7 qo‘riqlash.',
    shop: "Gavjum ko'chada birinchi qavatdagi tijorat maydoni, alohida kirish va vitrina oynalari.",
    warehouse: 'Yuk mashinalari kirishi uchun qulay ombor: rampa, uch fazali elektr, qo‘riqlanadigan hudud.',
    under_construction:
      'Turar-joy majmuasidagi yangi kvartira. Qurilish jarayonini platformada real vaqtda kuzatib boring; bo‘lib to‘lash imkoniyati bor.',
    state:
      "Davlat aktivlarini boshqarish tartibida elektron auktsionga qo'yilgan ob'ekt. Hujjatlar va texnik pasport auktsion sahifasida.",
  }
  const deal_ = deal === 'rent' ? ' Uzoq muddatli ijaraga beriladi, kommunal to‘lovlar alohida.' : ''
  return `${base[type]}${deal_} ${near} Manzil: ${district}.`
}

export function buildProperties(rng: Rng, now: Date): PropertySeed[] {
  let stateIdx = 0
  return PLAN.map((p, i) => {
    const loc = LOCATIONS[p.loc]
    const flags = new Set(p.flags ?? [])
    const status: Status = p.status ?? 'active'
    const { area, rooms } = sizeFor(p.type, rng)
    const perM2 = rng.float(loc.pricePerM2[0], loc.pricePerM2[1])
    const price = priceFor(p.type, p.deal, area, perM2, rng)
    const multiStorey = p.type === 'apartment' || p.type === 'under_construction' || p.type === 'office'
    const totalFloors = multiStorey ? rng.int(5, 16) : p.type === 'house' ? rng.int(1, 2) : 1
    const floor = multiStorey ? rng.int(1, totalFloors) : null
    const isNew = p.owner.startsWith('company')
    const yearBuilt = p.type === 'under_construction' ? null : isNew ? rng.int(2024, 2026) : rng.int(1972, 2021)
    const stage = p.type === 'under_construction' ? rng.pick(STAGES) : null
    // listed long enough ago for a 12-month price history; pending ones were just submitted
    const createdAt = new Date(now.getTime() - (status === 'pending' ? rng.int(1, 5) : rng.int(366, 430)) * DAY)
    const coord = jitterCoord(loc.lat, loc.lng, loc.region === 'Toshkent shahri' ? 1.6 : 2.5, rng)
    const street = rng.pick(loc.streets)
    const isState = p.type === 'state'
    const title = titleFor(p.type, p.deal, rooms, area, loc.district, isState ? stateIdx++ : 0)
    const r2o = flags.has('r2o') && p.deal === 'sale'
    const firstImage = (i % 6) + 1
    return {
      key: i + 1,
      owner: p.owner,
      type: p.type,
      dealType: p.deal,
      status,
      title,
      description: descriptionFor(p.type, p.deal, loc.district, rng),
      region: loc.region,
      district: loc.district,
      address: `${loc.district}, ${street}, ${rng.int(1, 120)}-uy`,
      lat: coord.lat,
      lng: coord.lng,
      cadastralNumber: `${loc.cadastralPrefix}:${String(rng.int(1, 30)).padStart(2, '0')}:${String(rng.int(1, 9)).padStart(2, '0')}:01:${String(rng.int(1, 9999)).padStart(4, '0')}`,
      areaM2: area,
      rooms,
      floor,
      totalFloors,
      yearBuilt,
      price,
      mortgageAvailable: flags.has('mortgage'),
      installmentMonths: flags.has('installment') ? rng.pick([12, 24, 36]) : null,
      discountPercent: flags.has('discount') ? rng.int(5, 10) : null,
      discountUntil: flags.has('discount') ? new Date(now.getTime() + rng.int(10, 40) * DAY) : null,
      constructionStage: stage ? stage[0] : null,
      constructionPercent: stage ? rng.int(stage[1], stage[2]) : null,
      r2oEnabled: r2o,
      r2oMonthlyPayment: r2o ? roundPrice(price * 0.011, 100_000) : null,
      r2oMinMonths: r2o ? rng.pick([24, 36, 48]) : null,
      r2oPriceLockUntil: r2o ? new Date(now.getTime() + 3 * 365 * DAY).toISOString().slice(0, 10) : null,
      r2oBuybackTerms: r2o
        ? "Har oylik to'lovning 40% qismi sotib olish narxiga hisoblanadi. Muddat oxirida qolgan summani to'lab mulkni sotib olishingiz yoki shartnomani uzaytirishingiz mumkin."
        : null,
      featuredUntil: flags.has('featured') && status === 'active' ? new Date(now.getTime() + rng.int(7, 30) * DAY) : null,
      viewsCount: status === 'pending' ? 0 : rng.int(40, 2400),
      publishedAt: status === 'pending' ? null : new Date(createdAt.getTime() + rng.int(1, 3) * DAY),
      createdAt,
      images: [0, 1, 2].map((k) => ((firstImage - 1 + k * 2) % 6) + 1),
    }
  })
}
