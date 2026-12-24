// Owned by the legal module (about, contact, terms, privacy). ru/en must have the same shape.

export type LegalSection = { title: string; paragraphs: string[]; list?: string[] }

const terms: LegalSection[] = [
  {
    title: 'Umumiy qoidalar',
    paragraphs: [
      "Ushbu Foydalanish shartlari (keyingi o'rinlarda — Shartlar) 3D MULK ko'chmas mulk platformasi (keyingi o'rinlarda — Platforma) va undan foydalanuvchi har qanday jismoniy yoki yuridik shaxs (keyingi o'rinlarda — Foydalanuvchi) o'rtasidagi munosabatlarni tartibga soladi.",
      "Shartlar O'zbekiston Respublikasi Fuqarolik kodeksiga muvofiq ommaviy oferta hisoblanadi. Ro'yxatdan o'tish yoki Platformadan foydalanishni boshlash Shartlarning to'liq va so'zsiz qabul qilinganini bildiradi.",
      "Platforma O'zbekiston Respublikasining \"Elektron tijorat to'g'risida\"gi, \"Shaxsga doir ma'lumotlar to'g'risida\"gi, \"Elektron raqamli imzo to'g'risida\"gi qonunlari va boshqa qonun hujjatlariga muvofiq faoliyat yuritadi.",
    ],
  },
  {
    title: "Ro'yxatdan o'tish va hisob",
    paragraphs: [
      "Platformada 18 yoshga to'lgan muomalaga layoqatli shaxslar va qonuniy ro'yxatdan o'tgan tashkilotlar ro'yxatdan o'tishi mumkin. Foydalanuvchi o'zi haqida to'g'ri, to'liq va dolzarb ma'lumot berishi shart.",
      "Bitimlar, e-auktsion va to'lovlar uchun shaxsni tasdiqlash (KYC) talab qilinadi: pasport yoki ID-karta ma'lumotlari tekshiriladi. Tasdiqdan o'tmagan hisob uchun ayrim funksiyalar cheklanadi.",
      "Foydalanuvchi login, parol va ikki bosqichli autentifikatsiya kodlarini sir saqlashi va hisobidan amalga oshirilgan barcha harakatlar uchun javobgar bo'ladi. Ruxsatsiz kirish holati darhol Platformaga xabar qilinishi kerak.",
    ],
  },
  {
    title: 'Rollar va kabinetlar',
    paragraphs: ["Platformada quyidagi rollar mavjud, har bir rol faqat o'z kabinetidagi amallarni bajaradi:"],
    list: [
      "Qurilish kompaniyasi — Platforma bilan shartnoma tuzib, tashkilot faollashtirilgandan so'ng e'lon joylashtiradi;",
      "Xaridor — mulklarni ko'radi, sotuvchi bilan muloqot qiladi, bitim tuzadi va to'lov qiladi;",
      "Investor — portfelni yuritadi, narxlarni kuzatadi, ulushli investitsiya va auktsionlarda qatnashadi;",
      "Rieltor / agent — mijozlarini boshqaradi va kelishilgan komission asosida bitimlarda vositachilik qiladi;",
      "Bank / ipoteka hamkori — ipoteka mahsulotlarini joylaydi va arizalarni ko'rib chiqadi;",
      "Davlat operatori — davlat mulkini e-auktsionga qo'yadi va natijalarni tasdiqlaydi (Platforma administratori tomonidan tayinlanadi).",
    ],
  },
  {
    title: "E'lonlarni joylashtirish qoidalari",
    paragraphs: [
      "Sotuvchi mulkka nisbatan egalik yoki tasarruf etish huquqiga ega ekanini kafolatlaydi va so'ralganda tasdiqlovchi hujjatlarni (kadastr ko'chirmasi, ishonchnoma va h.k.) taqdim etadi.",
      "E'londagi narx, maydon, manzil, rasm, 3D model va boshqa ma'lumotlar haqiqatga mos bo'lishi kerak. Narxlar O'zbekiston so'mida ko'rsatiladi.",
      "Barcha e'lonlar moderatsiyadan o'tadi. Platforma qoidalarga zid, chalg'ituvchi, takroriy yoki uchinchi shaxslar huquqlarini buzuvchi e'lonlarni sababini ko'rsatgan holda rad etish yoki o'chirish huquqiga ega.",
      "Taqiqlanadi: soxta e'lonlar, boshqa shaxslarning rasmlaridan ruxsatsiz foydalanish, Platformadan tashqari to'lovga undash, kamsituvchi yoki qonunga zid kontent.",
    ],
  },
  {
    title: 'E-auktsion',
    paragraphs: [
      "E-auktsionda faqat KYC tasdiqidan o'tgan va lot shartlarida belgilangan garov depozitini (hamda mavjud bo'lsa, ishtirok to'lovini) to'lagan Foydalanuvchilar qatnashadi.",
      "Berilgan taklif (stavka) qaytarib olinmaydi va majburiyat hisoblanadi. Auktsion tugashiga oz vaqt qolganda berilgan taklif tugash vaqtini avtomatik uzaytirishi mumkin (anti-snayping).",
      "G'olib lot hujjatlarida ko'rsatilgan muddatda to'liq to'lovni amalga oshiradi va natijalar bayonnomasini elektron raqamli imzo bilan imzolaydi. Belgilangan muddatda to'lov qilinmasa, garov depoziti qaytarilmaydi.",
      "G'olib bo'lmagan ishtirokchilarning garov depozitlari auktsion yakunlangandan so'ng to'lov tizimi orqali qaytariladi.",
    ],
  },
  {
    title: "To'lovlar va eskrou",
    paragraphs: [
      "To'lovlar Platformaga ulangan litsenziyalangan to'lov tizimlari (Payme, Click, Uzum va boshqalar) orqali amalga oshiriladi. Platforma bank kartasi ma'lumotlarini saqlamaydi.",
      "Bitim bo'yicha mablag' xavfsiz eskrou tartibida ushlab turiladi va ikkala tomon shartnomani imzolagandan va bitim shartlari bajarilgandan so'ng sotuvchiga o'tkaziladi. Bitim bekor qilinsa, mablag' qonunchilik va shartnoma shartlariga muvofiq qaytariladi.",
      "Platformadan tashqarida amalga oshirilgan to'lovlar uchun Platforma javobgar emas.",
    ],
  },
  {
    title: 'Komissiya va tariflar',
    paragraphs: [
      "Platforma orqali yakunlangan bitimdan sotuvchidan komissiya undiriladi. Komissiya miqdori (odatda bitim summasining 1–3%) Platforma sozlamalarida belgilanadi va bitim tuzilishidan oldin ko'rsatiladi.",
      "Qurilish kompaniyalari uchun obuna tariflari (Standart, Pro), premium joylashtirish, auktsion ishtirok to'lovi va boshqa pullik xizmatlar narxlari tegishli bo'limlarda e'lon qilinadi. Rieltor komissiyasi tomonlar kelishuviga ko'ra belgilanadi.",
    ],
  },
  {
    title: 'Rent-to-Own',
    paragraphs: [
      "Rent-to-Own rejimida ijarachi oylik to'lovlarni amalga oshiradi, ularning kelishilgan ulushi mulkning sotib olish narxiga hisoblanadi. Sotib olish narxi shartnoma tuzilgan kuni qulflanadi.",
      "To'lovlar kechiktirilsa, shartnomada belgilangan oqibatlar qo'llaniladi. Muddat yakunida ijarachi mulkni sotib olish, shartnomani uzaytirish yoki undan chiqish huquqiga ega.",
    ],
  },
  {
    title: 'Javobgarlik',
    paragraphs: [
      "Platforma axborot vositachisi hisoblanadi va eskrou xizmatidan tashqari Foydalanuvchilar o'rtasidagi bitimlarning tarafi emas. E'lonlar mazmuni uchun ularni joylagan Foydalanuvchi javobgar.",
      "AI narx baholash, AI Match va AI yordamchi natijalari tavsiyaviy xarakterga ega va litsenziyalangan baholovchining rasmiy hisoboti o'rnini bosmaydi.",
      "Platforma texnik nosozliklar, uchinchi shaxslar xizmatlari (to'lov tizimlari, SMS, xarita) ishidagi uzilishlar va fors-major holatlari natijasida yetkazilgan bilvosita zarar uchun javobgar emas. Platformaning javobgarligi har qanday holatda Foydalanuvchi tomonidan Platformaga to'langan xizmat haqi miqdori bilan cheklanadi.",
    ],
  },
  {
    title: 'Intellektual mulk',
    paragraphs: [
      "Platforma dasturiy ta'minoti, dizayni va brendi Platforma egasiga tegishli. Foydalanuvchi o'zi yuklagan kontent (rasm, 3D model, tavsif) unga tegishli bo'lib qoladi va Platformaga uni e'lonni ko'rsatish maqsadida foydalanish uchun nooziq litsenziya beradi.",
    ],
  },
  {
    title: "Nizolarni hal qilish",
    paragraphs: [
      "Shartlarga O'zbekiston Respublikasi qonunchiligi qo'llaniladi. Nizolar avvalo muzokaralar yo'li bilan hal qilinadi; da'vo (pretenziya) 30 kun ichida ko'rib chiqiladi.",
      "Kelishuvga erishilmasa, nizo O'zbekiston Respublikasi qonunchiligida belgilangan tartibda vakolatli sudda ko'rib chiqiladi.",
    ],
  },
  {
    title: "Shartlarning o'zgarishi",
    paragraphs: [
      "Platforma Shartlarni o'zgartirish huquqiga ega. Muhim o'zgarishlar kuchga kirishidan kamida 10 kun oldin Platformada e'lon qilinadi va email orqali xabar beriladi. O'zgarishlardan keyin foydalanishni davom ettirish ularga rozilikni bildiradi.",
    ],
  },
]

const privacy: LegalSection[] = [
  {
    title: 'Umumiy qoidalar',
    paragraphs: [
      "Ushbu Maxfiylik siyosati 3D MULK Platformasi Foydalanuvchilarining shaxsga doir ma'lumotlarini yig'ish, qayta ishlash, saqlash va himoya qilish tartibini belgilaydi.",
      "Siyosat O'zbekiston Respublikasining \"Shaxsga doir ma'lumotlar to'g'risida\"gi Qonuni (O'RQ-547) va boshqa qonun hujjatlariga muvofiq ishlab chiqilgan. Ro'yxatdan o'tish orqali Foydalanuvchi o'z ma'lumotlarini ushbu Siyosatda ko'rsatilgan maqsadlarda qayta ishlashga rozilik beradi.",
    ],
  },
  {
    title: "Qanday ma'lumotlar yig'iladi",
    paragraphs: ["Biz faqat xizmat ko'rsatish uchun zarur bo'lgan ma'lumotlarni yig'amiz:"],
    list: [
      "Hisob ma'lumotlari: F.I.Sh., email, telefon raqami, tanlangan rol, til va bildirishnoma sozlamalari;",
      "Shaxsni tasdiqlash (KYC): hujjat turi, pasport/ID-karta raqami va hujjat nusxasi;",
      "Tashkilot ma'lumotlari: nomi, STIR, aloqa ma'lumotlari (kompaniya va banklar uchun);",
      "Faoliyat ma'lumotlari: e'lonlar, sevimlilar, qidiruvlar, xabarlar, uchrashuvlar, bitimlar, auktsion takliflari, ipoteka arizalari;",
      "To'lov ma'lumotlari: summa, maqsad, to'lov tizimidagi tranzaksiya identifikatori (karta ma'lumotlari bizda saqlanmaydi);",
      "Texnik ma'lumotlar: IP manzil, brauzer turi, kirish vaqtlari, sessiya, til va mavzu cookie fayllari.",
    ],
  },
  {
    title: 'Qayta ishlash maqsadlari',
    paragraphs: [
      "Ma'lumotlar hisobni yaratish va himoya qilish, e'lonlarni joylashtirish va moderatsiya qilish, bitim, e-auktsion va to'lovlarni amalga oshirish, firibgarlik va jinoiy daromadlarni legallashtirishga qarshi kurashish (AML/KYC) talablarini bajarish, bildirishnomalar yuborish, AI tavsiyalarni shakllantirish va xizmat sifatini yaxshilash uchun qayta ishlanadi.",
    ],
  },
  {
    title: 'Saqlash joyi',
    paragraphs: [
      "O'zbekiston Respublikasi fuqarolarining shaxsga doir ma'lumotlari qonun talabiga muvofiq O'zbekiston Respublikasi hududida joylashgan serverlardagi ma'lumotlar bazalarida saqlanadi.",
      "AI yordamchiga yuborilgan savollar javob tayyorlash uchun sun'iy intellekt provayderiga uzatilishi mumkin. Shu sababli yordamchiga pasport raqami, karta ma'lumotlari va boshqa maxfiy ma'lumotlarni yozmang.",
    ],
  },
  {
    title: 'Saqlash muddatlari',
    paragraphs: ["Ma'lumotlar maqsadga erishish uchun zarur muddatda saqlanadi:"],
    list: [
      "hisob ma'lumotlari — hisob faol bo'lgan davrda va u o'chirilgandan keyin 3 yil;",
      "KYC va bitimlar bo'yicha ma'lumotlar — AML talablariga muvofiq munosabatlar tugaganidan keyin kamida 5 yil;",
      "audit jurnali va xavfsizlik loglari — 3 yil;",
      "texnik loglar va sessiyalar — 12 oygacha.",
    ],
  },
  {
    title: "Ma'lumotlarni himoya qilish",
    paragraphs: [
      "Barcha ulanishlar TLS orqali shifrlanadi. Pasport/ID raqamlari va ikki bosqichli autentifikatsiya kalitlari AES-256-GCM algoritmi bilan shifrlangan holda saqlanadi, parollar esa argon2id orqali xeshlanadi va ochiq ko'rinishda saqlanmaydi.",
      "Ma'lumotlarga kirish rollar asosida cheklangan (RBAC), barcha muhim amallar audit jurnalida qayd etiladi, ma'lumotlar bazasining zaxira nusxalari muntazam yaratiladi.",
    ],
  },
  {
    title: 'Uchinchi shaxslarga berish',
    paragraphs: [
      "Biz shaxsga doir ma'lumotlarni sotmaymiz. Ma'lumotlar faqat xizmat ko'rsatish uchun zarur hajmda quyidagilarga beriladi: to'lov tizimlari (Payme, Click, Uzum), SMS va email yetkazib beruvchilar, bitimning ikkinchi tomoni, siz ariza yuborgan bank, shuningdek qonunda belgilangan hollarda vakolatli davlat organlari.",
    ],
  },
  {
    title: 'Cookie fayllar',
    paragraphs: [
      "Platforma faqat zarur cookie fayllardan foydalanadi: kirish sessiyasi, tanlangan til va mavzu. Reklama va kuzatuv cookie fayllari ishlatilmaydi.",
    ],
  },
  {
    title: 'Foydalanuvchi huquqlari',
    paragraphs: ['Siz quyidagi huquqlarga egasiz:'],
    list: [
      "o'zingiz haqingizdagi ma'lumotlar qayta ishlanayotgani va ularning mazmuni haqida ma'lumot olish;",
      "noto'g'ri yoki eskirgan ma'lumotlarni tuzatish (profil sozlamalarida yoki murojaat orqali);",
      "qonunda saqlash majburiyati belgilanmagan ma'lumotlarni o'chirishni talab qilish va rozilikni qaytarib olish;",
      "bildirishnoma kanallarini (SMS, email) o'chirish;",
      "huquqlaringiz buzilgan deb hisoblasangiz, vakolatli davlat organiga yoki sudga murojaat qilish.",
    ],
  },
  {
    title: 'Voyaga yetmaganlar',
    paragraphs: ["Platforma 18 yoshga to'lmagan shaxslar uchun mo'ljallanmagan va ularning ma'lumotlarini ongli ravishda yig'maydi."],
  },
  {
    title: "Siyosatning o'zgarishi va aloqa",
    paragraphs: [
      "Siyosatga kiritilgan o'zgarishlar ushbu sahifada e'lon qilinadi, muhim o'zgarishlar haqida email orqali xabar beriladi.",
      "Shaxsga doir ma'lumotlar bo'yicha murojaatlar uchun: privacy@3dmulk.uz yoki \"Bog'lanish\" sahifasidagi shakl. Murojaatlar qonunda belgilangan muddatlarda ko'rib chiqiladi.",
    ],
  },
]

const messages = {
  notice: "Ushbu hujjat namunaviy matn bo'lib, rasmiy e'lon qilinishidan oldin yurist tomonidan ko'rib chiqilishi va tasdiqlanishi kerak.",
  updated: 'Oxirgi yangilanish: {date}',
  toc: 'Mundarija',
  about: {
    metaTitle: 'Biz haqimizda',
    metaDescription: "3D MULK — O'zbekiston ko'chmas mulk bozorini 3D texnologiyalar va sun'iy intellekt yordamida raqamlashtiruvchi platforma.",
    title: 'Biz haqimizda',
    lead: "3D MULK — xaridorlar, sotuvchilar, investorlar, banklar va davlat muassasalari uchun yagona ishonchli ko'chmas mulk platformasi.",
    missionTitle: 'Bizning maqsadimiz',
    mission:
      "O'zbekistondagi ko'chmas mulk bozorini to'liq raqamlashtirish: uy-joy va tijorat mulkini sotish, ijaraga berish, davlat mulkini e-auktsion orqali sotish, investitsiya va Rent-to-Own imkoniyatlarini bir joyda, shaffof va xavfsiz tarzda taqdim etish.",
    problemsTitle: 'Qanday muammolarni hal qilamiz',
    problems: [
      { title: 'Shaffoflik va firibgarlik', text: "Tasdiqlangan sotuvchilar, KYC, moderatsiya, eskrou to'lov va audit jurnali bitimlarni xavfsiz qiladi." },
      { title: "Mulkni ko'rmasdan tanlash", text: "3D modellar, 360° turlar va qurilish kameralari mulkni uydan chiqmay to'liq o'rganish imkonini beradi." },
      { title: 'Murakkab hujjatlar', text: "Shartnomalar avtomatik tayyorlanadi va elektron imzo bilan bir necha daqiqada imzolanadi." },
      { title: 'Investorlar uchun tahlil', text: "Portfel, ROI hisoblari, narx monitoringi va AI kuzatuv agenti bozorni doimiy kuzatib boradi." },
      { title: "Qog'ozdagi davlat auktsionlari", text: "Davlat mulki onlayn, jonli taymer va ochiq takliflar bilan shaffof auktsionda sotiladi." },
      { title: "O'zbek tilidagi raqamli xizmat", text: "Platforma va AI yordamchi o'zbek, rus va ingliz tillarida ishlaydi." },
    ],
    rolesTitle: 'Platformada kimlar ishlaydi',
    rolesLead: "Har bir ishtirokchi o'z vazifalariga moslashtirilgan alohida kabinetga ega.",
    roles: {
      company: "E'lonlar, 3D vizualizatsiya, qurilish jarayoni va sotuv statistikasi.",
      buyer: "Qidiruv, 3D ko'rish, chat, uchrashuvlar, xavfsiz to'lov va shartnoma.",
      investor: 'Portfel, narx monitoringi, ROI hisobi va ulushli investitsiyalar.',
      realtor: 'Mijozlar bazasi (CRM), kelishuvlar va komission hisobi.',
      bank: 'Ipoteka mahsulotlari, arizalar va dastlabki tasdiq.',
      state_operator: "Davlat mulki e-auktsionlarini e'lon qilish va natijalarni tasdiqlash.",
      super_admin: 'Platforma boshqaruvi, moderatsiya, sozlamalar va hisobotlar.',
    },
    ctaTitle: "Savollaringiz bormi?",
    ctaText: "Hamkorlik, qurilish kompaniyalari va banklarni ulash bo'yicha biz bilan bog'laning.",
    ctaButton: "Bog'lanish",
  },
  contact: {
    metaTitle: "Bog'lanish",
    metaDescription: "3D MULK jamoasi bilan bog'laning: call-markaz, email va murojaat shakli.",
    title: "Bog'lanish",
    lead: "Savol, taklif yoki hamkorlik bo'yicha yozing — ish kunlari 24 soat ichida javob beramiz.",
    infoTitle: "Aloqa ma'lumotlari",
    phone: 'Telefon',
    email: 'Email',
    address: 'Manzil',
    addressValue: "Toshkent shahri, O'zbekiston Respublikasi",
    hours: 'Ish vaqti',
    form: {
      title: 'Murojaat yuborish',
      name: 'Ismingiz',
      contact: 'Telefon yoki email',
      contactHint: 'Javob berishimiz uchun: +998 90 123 45 67 yoki siz@example.uz',
      message: 'Xabar',
      submit: 'Yuborish',
      success: "Rahmat! Murojaatingiz qabul qilindi, tez orada siz bilan bog'lanamiz.",
      honeypot: "Bu maydonni bo'sh qoldiring",
      privacy: "Yuborish orqali siz {link} ga muvofiq ma'lumotlaringiz qayta ishlanishiga rozilik bildirasiz.",
      privacyLink: 'Maxfiylik siyosati',
    },
  },
  terms: {
    metaTitle: 'Foydalanish shartlari',
    metaDescription: "3D MULK platformasidan foydalanish shartlari: rollar, e'lonlar, e-auktsion, to'lovlar, komissiya va javobgarlik.",
    title: 'Foydalanish shartlari',
    sections: terms,
  },
  privacy: {
    metaTitle: 'Maxfiylik siyosati',
    metaDescription: "3D MULK shaxsga doir ma'lumotlarni qanday yig'ishi, saqlashi va himoya qilishi haqida.",
    title: 'Maxfiylik siyosati',
    sections: privacy,
  },
}

export default messages
