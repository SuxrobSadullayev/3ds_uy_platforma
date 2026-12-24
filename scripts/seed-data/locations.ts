// Demo locations: district centers and 2026 market prices per m² for apartments (so'm).

export type LocationKey =
  | 'yunusobod'
  | 'mirzoUlugbek'
  | 'chilonzor'
  | 'yakkasaroy'
  | 'shayxontohur'
  | 'mirobod'
  | 'sergeli'
  | 'yashnobod'
  | 'olmazor'
  | 'uchtepa'
  | 'bektemir'
  | 'yangihayot'
  | 'samarqand'
  | 'buxoro'

export type Location = {
  region: 'Toshkent shahri' | 'Samarqand' | 'Buxoro'
  district: string
  lat: number
  lng: number
  /** apartment price per m², so'm: [min, max] */
  pricePerM2: [number, number]
  streets: readonly string[]
  cadastralPrefix: string
}

const mln = 1_000_000

export const LOCATIONS: Record<LocationKey, Location> = {
  yunusobod: {
    region: 'Toshkent shahri',
    district: 'Yunusobod tumani',
    lat: 41.3655,
    lng: 69.2869,
    pricePerM2: [13 * mln, 16 * mln],
    streets: ["Amir Temur shoh ko'chasi", "Bog'ishamol ko'chasi", 'Yunusobod 11-mavze', "Shahriston ko'chasi"],
    cadastralPrefix: '10:11',
  },
  mirzoUlugbek: {
    region: 'Toshkent shahri',
    district: "Mirzo Ulug'bek tumani",
    lat: 41.3381,
    lng: 69.3346,
    pricePerM2: [12.5 * mln, 16.5 * mln],
    streets: ["Buyuk Ipak Yo'li ko'chasi", "Mustaqillik shoh ko'chasi", 'Qorasuv-3 mavzesi', "Ziyolilar ko'chasi"],
    cadastralPrefix: '10:07',
  },
  chilonzor: {
    region: 'Toshkent shahri',
    district: 'Chilonzor tumani',
    lat: 41.2756,
    lng: 69.2034,
    pricePerM2: [10.5 * mln, 13 * mln],
    streets: ["Bunyodkor shoh ko'chasi", "Qatortol ko'chasi", 'Chilonzor 9-kvartal', "Muqimiy ko'chasi"],
    cadastralPrefix: '10:09',
  },
  yakkasaroy: {
    region: 'Toshkent shahri',
    district: 'Yakkasaroy tumani',
    lat: 41.2934,
    lng: 69.2562,
    pricePerM2: [15 * mln, 18 * mln],
    streets: ["Shota Rustaveli ko'chasi", "Bobur ko'chasi", "Kichik halqa yo'li", "Abdulla Qahhor ko'chasi"],
    cadastralPrefix: '10:03',
  },
  shayxontohur: {
    region: 'Toshkent shahri',
    district: 'Shayxontohur tumani',
    lat: 41.3226,
    lng: 69.2296,
    pricePerM2: [12.5 * mln, 16 * mln],
    streets: ["Navoiy ko'chasi", "Zarqaynar ko'chasi", "Ko'kcha ko'chasi", "Samarqand Darvoza ko'chasi"],
    cadastralPrefix: '10:05',
  },
  mirobod: {
    region: 'Toshkent shahri',
    district: 'Mirobod tumani',
    lat: 41.2966,
    lng: 69.2874,
    pricePerM2: [15 * mln, 18 * mln],
    streets: ["Afrosiyob ko'chasi", "Mirobod ko'chasi", "Nukus ko'chasi", "Taras Shevchenko ko'chasi"],
    cadastralPrefix: '10:04',
  },
  sergeli: {
    region: 'Toshkent shahri',
    district: 'Sergeli tumani',
    lat: 41.2268,
    lng: 69.2191,
    pricePerM2: [9 * mln, 10.5 * mln],
    streets: ["Yangi Sergeli ko'chasi", 'Sergeli 7-mavze', "Quruvchilar ko'chasi", "Choshtepa ko'chasi"],
    cadastralPrefix: '10:10',
  },
  yashnobod: {
    region: 'Toshkent shahri',
    district: 'Yashnobod tumani',
    lat: 41.2902,
    lng: 69.3385,
    pricePerM2: [10.5 * mln, 13 * mln],
    streets: ["Mahtumquli ko'chasi", "Farg'ona yo'li ko'chasi", 'Tuzel-1 mavzesi', "Aviasozlar ko'chasi"],
    cadastralPrefix: '10:08',
  },
  olmazor: {
    region: 'Toshkent shahri',
    district: 'Olmazor tumani',
    lat: 41.3471,
    lng: 69.2189,
    pricePerM2: [10.5 * mln, 13 * mln],
    streets: ["Qorasaroy ko'chasi", "Talabalar shaharchasi ko'chasi", "Sebzor ko'chasi", "Farobiy ko'chasi"],
    cadastralPrefix: '10:06',
  },
  uchtepa: {
    region: 'Toshkent shahri',
    district: 'Uchtepa tumani',
    lat: 41.2951,
    lng: 69.1718,
    pricePerM2: [9.5 * mln, 11.5 * mln],
    streets: ["Lutfiy ko'chasi", 'Uchtepa 22-mavze', "Foziltepa ko'chasi", "Chig'atoy ko'chasi"],
    cadastralPrefix: '10:12',
  },
  bektemir: {
    region: 'Toshkent shahri',
    district: 'Bektemir tumani',
    lat: 41.2093,
    lng: 69.3341,
    pricePerM2: [9 * mln, 10.5 * mln],
    streets: ["Husayn Boyqaro ko'chasi", "Bektemir ko'chasi", "Suzuk ota ko'chasi"],
    cadastralPrefix: '10:01',
  },
  yangihayot: {
    region: 'Toshkent shahri',
    district: 'Yangihayot tumani',
    lat: 41.2235,
    lng: 69.2551,
    pricePerM2: [9 * mln, 11 * mln],
    streets: ["Yangihayot ko'chasi", "Mehnatobod ko'chasi", "Zangiota yo'li ko'chasi"],
    cadastralPrefix: '10:13',
  },
  samarqand: {
    region: 'Samarqand',
    district: 'Samarqand shahri',
    lat: 39.6542,
    lng: 66.9597,
    pricePerM2: [7 * mln, 10 * mln],
    streets: ["Registon ko'chasi", 'Universitet xiyoboni', "Dagbit ko'chasi", "Spitamen shoh ko'chasi"],
    cadastralPrefix: '14:01',
  },
  buxoro: {
    region: 'Buxoro',
    district: 'Buxoro shahri',
    lat: 39.7747,
    lng: 64.4286,
    pricePerM2: [6 * mln, 8.5 * mln],
    streets: ["Bahouddin Naqshband ko'chasi", "Muhammad Iqbol ko'chasi", "Piridastgir ko'chasi", "Alpomish ko'chasi"],
    cadastralPrefix: '03:01',
  },
}
