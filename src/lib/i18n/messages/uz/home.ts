// Owned by the home module. ru/en must have the same shape.
const messages = {
  meta: {
    title: "3D MULK — O'zbekistonning 3D ko'chmas mulk platformasi",
    description:
      "Kvartira, hovli, ofis va davlat mulkini 3D da ko'ring. Sotish, ijara, e-auktsion, Rent-to-Own, ipoteka va AI narx baholash — barchasi bir joyda.",
  },
  hero: {
    eyebrow: "O'zbekistonning birinchi 3D ko'chmas mulk platformasi",
    title: "Uyingizni 3D da ko'ring, ishonch bilan tanlang",
    subtitle:
      "Tasdiqlangan e'lonlar, 360° virtual turlar, shaffof e-auktsionlar va AI narx baholash. Mulkni uydan chiqmasdan to'liq o'rganing.",
    imageAlt: 'Toshkent shahrining zamonaviy turar-joy majmualari',
  },
  search: {
    title: 'Mulk qidirish',
    dealType: 'Bitim turi',
    type: 'Mulk turi',
    anyType: 'Barcha turlar',
    region: 'Hudud',
    anyRegion: 'Barcha hududlar',
    maxPrice: "Narx (gacha), so'm",
    maxPricePlaceholder: 'Masalan, 900 000 000',
    rooms: 'Xonalar',
    anyRooms: "Farqi yo'q",
    roomsOption: '{n} xona',
    roomsOptionPlus: '{n}+ xona',
    submit: 'Qidirish',
  },
  stats: {
    title: 'Platforma raqamlarda',
    activeListings: "Faol e'lonlar",
    users: 'Foydalanuvchilar',
    deals: 'Yakunlangan bitimlar',
    auctions: "E-auktsion lotlari",
  },
  categories: {
    title: 'Mulk turlari',
    subtitle: "O'zingizga kerakli toifani tanlang",
    count: "{n} ta e'lon",
  },
  featured: {
    title: 'Tavsiya etilgan mulklar',
    subtitle: "Tekshirilgan sotuvchilarning eng so'nggi takliflari",
    viewAll: "Barcha e'lonlar",
    empty: "Hozircha faol e'lonlar yo'q",
    emptyText: "Yangi e'lonlar moderatsiyadan o'tishi bilan shu yerda paydo bo'ladi.",
  },
  auctions: {
    title: 'Davlat mulki e-auktsioni',
    subtitle: 'Shaffof, onlayn va hamma uchun teng sharoitda',
    live: 'Jonli',
    scheduled: 'Tez kunda',
    lot: 'Lot №{n}',
    startingPrice: "Boshlang'ich narx",
    currentPrice: 'Joriy narx',
    endsAt: 'Tugaydi: {date}',
    startsAt: 'Boshlanadi: {date}',
    bids: '{n} ta taklif',
    viewAll: 'Barcha auktsionlar',
    empty: "Hozircha faol auktsionlar yo'q",
    emptyText: "Yangi lotlar e'lon qilinishi bilan shu yerda ko'rinadi.",
  },
  how: {
    title: 'Platforma qanday ishlaydi',
    subtitle: "Har bir ishtirokchi uchun alohida kabinet va aniq jarayon",
    roles: {
      buyer: {
        title: 'Xaridor',
        steps: [
          "Filtr, xarita va AI Match orqali mos mulkni toping",
          "3D model va 360° tur bilan uydan chiqmay ko'ring, sotuvchi bilan chatda gaplashing",
          "Xavfsiz eskrou to'lov va e-imzo bilan bitimni yakunlang",
        ],
      },
      company: {
        title: 'Qurilish kompaniyasi',
        steps: [
          "Kompaniyani ro'yxatdan o'tkazing va shartnoma asosida kabinetni faollashtiring",
          "E'lon, 3D model, panorama va qurilish jarayoni kamerasini yuklang",
          "So'rovlar, uchrashuvlar va sotuv statistikasini bir joyda boshqaring",
        ],
      },
      investor: {
        title: 'Investor',
        steps: [
          "Portfelingizni qo'shing va ROI, ijara daromadi hamda qiymat o'sishini kuzating",
          "AI kuzatuv agenti narx o'zgarishlari haqida darhol xabar beradi",
          "Ulushli investitsiya va auktsion lotlari orqali portfelni kengaytiring",
        ],
      },
      bank: {
        title: 'Bank / ipoteka hamkori',
        steps: [
          "Ipoteka mahsulotlaringizni foiz, muddat va boshlang'ich to'lov bilan joylang",
          "Xaridorlardan tayyor mulk ma'lumotlari bilan arizalarni qabul qiling",
          "Dastlabki tasdiq (pre-approval) va qarorlarni onlayn yuboring",
        ],
      },
    },
  },
  features: {
    title: "Nega aynan 3D MULK",
    tour3d: {
      title: '3D va 360° virtual tur',
      text: "Har bir xonani istalgan burchakdan ko'ring, o'lchamlarni tekshiring, izohlarni o'qing — mulkka bormasdan to'liq tasavvur hosil qiling.",
      cta: "3D e'lonlarni ko'rish",
    },
    ai: {
      title: 'AI narx baholash va yordamchi',
      text: "Sun'iy intellekt hudud, maydon va bozor ma'lumotlari asosida adolatli narxni hisoblaydi. O'zbek tilidagi yordamchi savollaringizga javob beradi.",
      cta: 'Narxni baholash',
    },
    r2o: {
      title: 'Rent-to-Own',
      text: "Avval ijarada yashang, to'lovlarning bir qismi uy narxiga hisoblansin. Narx shartnoma boshida qulflanadi va o'zgarmaydi.",
      cta: 'Rent-to-Own haqida',
    },
  },
  cta: {
    title: "Bugunoq qo'shiling",
    text: "Xaridor, investor, rieltor, qurilish kompaniyasi yoki bank sifatida ro'yxatdan o'ting — ro'yxatdan o'tish bepul.",
    register: "Ro'yxatdan o'tish",
    browse: "E'lonlarni ko'rish",
  },
  offline: {
    title: "Internet aloqasi yo'q",
    text: "Sahifani yuklab bo'lmadi. Avval ko'rilgan va saqlangan mulklar internetsiz ham ochiladi.",
    retry: 'Qayta urinish',
    saved: 'Internetsiz ochiladigan mulklar',
    savedEmpty: "Hali internetsiz ochiladigan mulklar yo'q. Mulk sahifalarini internet bor paytda oching — ular avtomatik saqlanadi.",
  },
}

export default messages
