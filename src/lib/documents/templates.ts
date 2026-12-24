import { formatMoney, formatNumber } from '@/lib/format'
import { amountInUzWords } from './number-words'

/** Same values as the `document_kind` enum in the DB schema. */
export const DOCUMENT_KINDS = [
  'sale_contract',
  'rent_contract',
  'r2o_contract',
  'auction_protocol',
  'act',
  'receipt',
  'payment_schedule',
] as const
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

/** Kinds that parties sign; receipts and payment schedules are informational. */
export const SIGNABLE_KINDS: readonly DocumentKind[] = ['sale_contract', 'rent_contract', 'r2o_contract', 'auction_protocol', 'act']

export type DocParty = {
  fullName: string
  /** last 4 characters of the passport / ID number — pass only when KYC is verified */
  passportLast4?: string | null
  phone?: string | null
  email?: string | null
  /** organization name and STIR when the party acts for a company */
  organization?: { name: string; tin: string } | null
}

export type DocProperty = {
  title: string
  typeLabel: string
  region: string
  district: string
  address: string
  cadastralNumber: string | null
  areaM2: number
  rooms: number
  floor?: number | null
  totalFloors?: number | null
}

type Base = { number: string; date: Date }

const DATE_FMT = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Tashkent' })
/** Legal documents use dd.mm.yyyy (Tashkent time) regardless of the UI locale. */
function docDate(d: Date): string {
  return DATE_FMT.format(d)
}

export type DocumentDataMap = {
  sale_contract: Base & {
    seller: DocParty
    buyer: DocParty
    property: DocProperty
    amount: number
    commissionPercent: number
    commissionAmount: number
    realtorCommissionAmount: number
  }
  rent_contract: Base & {
    landlord: DocParty
    tenant: DocParty
    property: DocProperty
    monthlyRent: number
    termMonths: number
    startDate: Date
    deposit: number
  }
  r2o_contract: Base & {
    seller: DocParty
    tenant: DocParty
    property: DocProperty
    lockedPrice: number
    monthlyPayment: number
    equityPercent: number
    termMonths: number
    startDate: Date
  }
  auction_protocol: Base & {
    lotNumber: string
    auctionTitle: string
    organizer: DocParty
    winner: DocParty
    property: DocProperty | null
    startingPrice: number
    finalPrice: number
    bidCount: number
    endedAt: Date
    paymentDueAt: Date | null
  }
  act: Base & {
    transferor: DocParty
    receiver: DocParty
    property: DocProperty
    contractNumber: string
    amount: number
  }
  receipt: Base & {
    payer: DocParty
    purpose: string
    amount: number
    paymentId: string
    provider: string
    providerTxId: string | null
    paidAt: Date
  }
  payment_schedule: Base & {
    payer: DocParty
    payee: DocParty
    property: DocProperty
    rows: { seq: number; dueDate: Date; amount: number }[]
  }
}

export type RenderedDocument = { title: string; body: string }

const TITLES: Record<DocumentKind, string> = {
  sale_contract: "Ko'chmas mulk oldi-sotdi shartnomasi",
  rent_contract: "Ko'chmas mulk ijarasi shartnomasi",
  r2o_contract: 'Ijara asosida sotib olish (Rent-to-Own) shartnomasi',
  auction_protocol: 'Elektron auktsion natijalari bayonnomasi',
  act: 'Mulkni qabul qilish-topshirish dalolatnomasi',
  receipt: "To'lov kvitansiyasi",
  payment_schedule: "To'lov jadvali",
}

export function documentTitle(kind: DocumentKind, number: string): string {
  return `${TITLES[kind]} № ${number}`
}

/** "1 250 000 so'm (bir million ikki yuz ellik ming so'm)" */
export function moneyWithWords(amount: number): string {
  return `${formatMoney(amount, 'uz')} (${amountInUzWords(amount)})`
}

function party(role: string, p: DocParty): string {
  const lines = [`${role}: ${p.fullName}`]
  if (p.organization) lines.push(`  Tashkilot: ${p.organization.name}, STIR ${p.organization.tin}`)
  if (p.passportLast4) lines.push(`  Shaxsni tasdiqlovchi hujjat: ****${p.passportLast4} (KYC tasdiqlangan)`)
  if (p.phone) lines.push(`  Telefon: ${p.phone}`)
  if (p.email) lines.push(`  Email: ${p.email}`)
  return lines.join('\n')
}

function propertyBlock(p: DocProperty): string {
  const floor =
    p.floor != null ? `, ${p.floor}${p.totalFloors != null ? `/${p.totalFloors}` : ''}-qavat` : ''
  return [
    `  Nomi: ${p.title} (${p.typeLabel})`,
    `  Manzil: ${p.region}, ${p.district}, ${p.address}`,
    `  Kadastr raqami: ${p.cadastralNumber ?? "ko'rsatilmagan"}`,
    `  Umumiy maydoni: ${formatNumber(p.areaM2, 2)} m², xonalar soni: ${p.rooms}${floor}`,
  ].join('\n')
}

function header(kind: DocumentKind, d: Base, place: string): string {
  return [documentTitle(kind, d.number).toUpperCase(), '', `${place}${' '.repeat(8)}${docDate(d.date)}`, ''].join('\n')
}

function signatures(roles: string[]): string {
  return ['', 'TOMONLARNING IMZOLARI', ...roles.map((r) => `${r}: ____________________`)].join('\n')
}

const PLATFORM_NOTE =
  "Ushbu hujjat 3D MULK platformasida elektron shaklda tuzilgan. Hujjat matnining SHA-256 xesh qiymati tomonlar tomonidan " +
  "elektron imzo (platforma imzosi yoki E-IMZO) bilan tasdiqlanadi va \"Elektron raqamli imzo to'g'risida\"gi O'zbekiston " +
  "Respublikasi Qonuniga muvofiq qog'ozdagi imzo bilan teng kuchga ega."

function sale(d: DocumentDataMap['sale_contract']): string {
  const sellerPayout = d.amount - d.commissionAmount - d.realtorCommissionAmount
  return [
    header('sale_contract', d, d.property.region),
    party('SOTUVCHI', d.seller),
    party('XARIDOR', d.buyer),
    '',
    "bir tomondan Sotuvchi, ikkinchi tomondan Xaridor (birgalikda \"Tomonlar\") quyidagilar haqida ushbu shartnomani tuzdilar:",
    '',
    '1. SHARTNOMA PREDMETI',
    "1.1. Sotuvchi quyidagi ko'chmas mulkni Xaridorning mulkiga topshirish, Xaridor esa uni qabul qilib, narxini to'lash majburiyatini oladi:",
    propertyBlock(d.property),
    "1.2. Sotuvchi mulk garovda, hibsda yoki nizoda emasligini va uchinchi shaxslarning huquqlari bilan cheklanmaganligini kafolatlaydi.",
    '',
    '2. NARX VA HISOB-KITOB TARTIBI',
    `2.1. Mulkning narxi: ${moneyWithWords(d.amount)}.`,
    "2.2. Xaridor narxni 3D MULK platformasining escrow (vositachi) hisobiga to'laydi. Mablag' mulk Xaridorga topshirilib, " +
      "qabul qilish-topshirish dalolatnomasi rasmiylashtirilgandan so'ng Sotuvchiga o'tkaziladi.",
    `2.3. Platforma komissiyasi (${formatNumber(d.commissionPercent, 2)}%): ${moneyWithWords(d.commissionAmount)} — Sotuvchi hisobidan ushlab qolinadi.`,
    ...(d.realtorCommissionAmount > 0
      ? [`2.4. Rieltor xizmati haqi: ${moneyWithWords(d.realtorCommissionAmount)} — Sotuvchi hisobidan ushlab qolinadi.`]
      : []),
    `${d.realtorCommissionAmount > 0 ? '2.5' : '2.4'}. Sotuvchiga o'tkaziladigan summa: ${moneyWithWords(sellerPayout)}.`,
    '',
    '3. TOMONLARNING HUQUQ VA MAJBURIYATLARI',
    "3.1. Sotuvchi mulkni dalolatnoma asosida, ushbu shartnoma imzolangandan so'ng kelishilgan muddatda Xaridorga topshiradi.",
    "3.2. Xaridor mulkni qabul qiladi va uning holatini dalolatnomada qayd etadi.",
    "3.3. Mulkka bo'lgan mulk huquqi qonunchilikda belgilangan tartibda davlat ro'yxatidan o'tkazilgan paytdan boshlab Xaridorga o'tadi.",
    '',
    '4. SHARTNOMANI BEKOR QILISH',
    "4.1. Shartnoma imzolangunga qadar har qaysi Tomon bitimdan voz kechishi mumkin; bu holda escrow hisobidagi mablag' Xaridorga to'liq qaytariladi.",
    "4.2. Imzolangandan so'ng shartnoma Tomonlarning kelishuvi yoki sud qarori bilan bekor qilinadi.",
    '',
    '5. YAKUNIY QOIDALAR',
    "5.1. Nizolar muzokaralar yo'li bilan, kelishuvga erishilmasa — O'zbekiston Respublikasi qonunchiligiga muvofiq sudda hal qilinadi.",
    `5.2. ${PLATFORM_NOTE}`,
    signatures(['Sotuvchi', 'Xaridor']),
  ].join('\n')
}

function rent(d: DocumentDataMap['rent_contract']): string {
  return [
    header('rent_contract', d, d.property.region),
    party('IJARAGA BERUVCHI', d.landlord),
    party('IJARACHI', d.tenant),
    '',
    '1. SHARTNOMA PREDMETI',
    "1.1. Ijaraga beruvchi quyidagi ko'chmas mulkni Ijarachiga vaqtincha egalik qilish va foydalanish uchun beradi:",
    propertyBlock(d.property),
    '',
    '2. IJARA MUDDATI VA HAQI',
    `2.1. Ijara muddati: ${d.termMonths} oy, ${docDate(d.startDate)} sanadan boshlab.`,
    `2.2. Oylik ijara haqi: ${moneyWithWords(d.monthlyRent)}.`,
    `2.3. Kafolat puli (depozit): ${moneyWithWords(d.deposit)}.`,
    "2.4. Ijara haqi har oyning kelishilgan sanasida 3D MULK platformasi orqali to'lanadi.",
    '',
    '3. TOMONLARNING MAJBURIYATLARI',
    "3.1. Ijaraga beruvchi mulkni foydalanishga yaroqli holatda topshiradi.",
    "3.2. Ijarachi mulkdan maqsadiga muvofiq foydalanadi, kommunal to'lovlarni o'z vaqtida amalga oshiradi va mulkni boshqa shaxsga qayta ijaraga bermaydi.",
    '',
    '4. YAKUNIY QOIDALAR',
    "4.1. Nizolar O'zbekiston Respublikasi qonunchiligiga muvofiq hal qilinadi.",
    `4.2. ${PLATFORM_NOTE}`,
    signatures(['Ijaraga beruvchi', 'Ijarachi']),
  ].join('\n')
}

function r2o(d: DocumentDataMap['r2o_contract']): string {
  const total = d.monthlyPayment * d.termMonths
  const equity = Math.round((total * d.equityPercent) / 100)
  return [
    header('r2o_contract', d, d.property.region),
    party('SOTUVCHI', d.seller),
    party('IJARACHI-XARIDOR', d.tenant),
    '',
    '1. SHARTNOMA PREDMETI',
    "1.1. Sotuvchi quyidagi mulkni Ijarachi-xaridorga ijaraga beradi va muddat oxirida uni qulflangan narxda sotib olish huquqini beradi:",
    propertyBlock(d.property),
    '',
    "2. NARX VA TO'LOVLAR",
    `2.1. Qulflangan sotib olish narxi: ${moneyWithWords(d.lockedPrice)}. Bu narx shartnoma muddati davomida o'zgarmaydi.`,
    `2.2. Oylik to'lov: ${moneyWithWords(d.monthlyPayment)}; muddat: ${d.termMonths} oy, ${docDate(d.startDate)} sanadan boshlab.`,
    `2.3. Har bir oylik to'lovning ${d.equityPercent}% qismi sotib olish narxiga hisoblanadi (muddat oxirigacha jami ${moneyWithWords(equity)}).`,
    "2.4. To'lov muddati o'tkazib yuborilsa, Sotuvchi platforma orqali ogohlantiriladi; ketma-ket uch oy to'lanmasa, Sotuvchi shartnomani bekor qilishga haqli.",
    '',
    '3. SOTIB OLISH OPSIONI',
    "3.1. Muddat yakunida Ijarachi-xaridor qolgan summani to'lab, mulkni sotib olishi yoki shartnomani Tomonlar kelishuvi bilan uzaytirishi mumkin.",
    '',
    '4. YAKUNIY QOIDALAR',
    "4.1. Nizolar O'zbekiston Respublikasi qonunchiligiga muvofiq hal qilinadi.",
    `4.2. ${PLATFORM_NOTE}`,
    signatures(['Sotuvchi', 'Ijarachi-xaridor']),
  ].join('\n')
}

function auction(d: DocumentDataMap['auction_protocol']): string {
  return [
    header('auction_protocol', d, d.property?.region ?? "O'zbekiston Respublikasi"),
    `Lot raqami: ${d.lotNumber}`,
    `Auktsion nomi: ${d.auctionTitle}`,
    party('TASHKILOTCHI', d.organizer),
    party("G'OLIB", d.winner),
    '',
    ...(d.property ? ['1. LOT TARKIBI', propertyBlock(d.property), ''] : []),
    '2. AUKTSION NATIJALARI',
    `2.1. Boshlang'ich narx: ${moneyWithWords(d.startingPrice)}.`,
    `2.2. Takliflar soni: ${d.bidCount}.`,
    `2.3. G'olib taklif qilgan yakuniy narx: ${moneyWithWords(d.finalPrice)}.`,
    `2.4. Auktsion yakunlangan vaqt: ${docDate(d.endedAt)}.`,
    ...(d.paymentDueAt ? [`2.5. G'olib yakuniy narxni ${docDate(d.paymentDueAt)} sanagacha to'lashi shart; to'lanmasa garov puli qaytarilmaydi.`] : []),
    '',
    `3. ${PLATFORM_NOTE}`,
    signatures(['Tashkilotchi', "G'olib"]),
  ].join('\n')
}

function act(d: DocumentDataMap['act']): string {
  return [
    header('act', d, d.property.region),
    `Asos: ${documentTitle('sale_contract', d.contractNumber)}`,
    party('TOPSHIRUVCHI', d.transferor),
    party('QABUL QILUVCHI', d.receiver),
    '',
    "1. Topshiruvchi quyidagi ko'chmas mulkni topshirdi, Qabul qiluvchi esa qabul qildi:",
    propertyBlock(d.property),
    `2. Mulkning shartnoma bo'yicha narxi: ${moneyWithWords(d.amount)}; narx to'liq to'langan.`,
    "3. Mulk kalitlari va texnik hujjatlari topshirildi. Qabul qiluvchining mulk holati yuzasidan e'tirozlari yo'q.",
    "4. Ushbu dalolatnoma imzolangan paytdan boshlab mulkni saqlash xavfi Qabul qiluvchiga o'tadi.",
    `5. ${PLATFORM_NOTE}`,
    signatures(['Topshiruvchi', 'Qabul qiluvchi']),
  ].join('\n')
}

function receipt(d: DocumentDataMap['receipt']): string {
  return [
    header('receipt', d, "O'zbekiston Respublikasi"),
    party("TO'LOVCHI", d.payer),
    'Qabul qiluvchi: 3D MULK platformasi',
    '',
    `To'lov maqsadi: ${d.purpose}`,
    `Summa: ${moneyWithWords(d.amount)}`,
    `To'lov tizimi: ${d.provider}`,
    `To'lov identifikatori: ${d.paymentId}`,
    `Tranzaksiya raqami: ${d.providerTxId ?? '—'}`,
    `To'langan sana: ${docDate(d.paidAt)}`,
    '',
    "Ushbu kvitansiya to'lov qabul qilinganini tasdiqlaydi va platforma tomonidan avtomatik shakllantirilgan.",
  ].join('\n')
}

function schedule(d: DocumentDataMap['payment_schedule']): string {
  const total = d.rows.reduce((s, r) => s + r.amount, 0)
  const width = Math.max(...d.rows.map((r) => formatMoney(r.amount, 'uz').length), 12)
  return [
    header('payment_schedule', d, d.property.region),
    party("TO'LOVCHI", d.payer),
    party('OLUVCHI', d.payee),
    'Mulk:',
    propertyBlock(d.property),
    '',
    `${'№'.padEnd(5)}${'Sana'.padEnd(14)}Summa`,
    ...d.rows.map((r) => `${String(r.seq).padEnd(5)}${docDate(r.dueDate).padEnd(14)}${formatMoney(r.amount, 'uz').padStart(width)}`),
    '',
    `Jami: ${moneyWithWords(total)}`,
    `To'lovlar soni: ${d.rows.length}`,
  ].join('\n')
}

/** Fills the Uzbek legal template of a document. Pure: the same input always gives the same text. */
export function renderDocument<K extends DocumentKind>(kind: K, data: DocumentDataMap[K]): RenderedDocument {
  const title = documentTitle(kind, data.number)
  switch (kind) {
    case 'sale_contract':
      return { title, body: sale(data as DocumentDataMap['sale_contract']) }
    case 'rent_contract':
      return { title, body: rent(data as DocumentDataMap['rent_contract']) }
    case 'r2o_contract':
      return { title, body: r2o(data as DocumentDataMap['r2o_contract']) }
    case 'auction_protocol':
      return { title, body: auction(data as DocumentDataMap['auction_protocol']) }
    case 'act':
      return { title, body: act(data as DocumentDataMap['act']) }
    case 'receipt':
      return { title, body: receipt(data as DocumentDataMap['receipt']) }
    case 'payment_schedule': {
      const d = data as DocumentDataMap['payment_schedule']
      if (d.rows.length === 0) throw new Error("To'lov jadvali bo'sh bo'lishi mumkin emas")
      return { title, body: schedule(d) }
    }
    default:
      throw new Error(`Unknown document kind: ${String(kind)}`)
  }
}
