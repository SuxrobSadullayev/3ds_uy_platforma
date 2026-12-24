// Owned by the ai module. ru/en must have the same shape.
const messages = {
  widget: {
    open: 'AI yordamchini ochish',
    close: 'Yordamchini yopish',
    title: 'AI yordamchi',
    subtitle: "Lotin yoki kirill alifbosida yozing",
    placeholder: 'Savolingizni yozing…',
    send: 'Yuborish',
    you: 'Siz',
    assistant: 'Yordamchi',
    thinking: 'Javob tayyorlanmoqda…',
    greeting:
      "Salom! Men 3D MULK yordamchisiman. Ipoteka, ijara, auktsion, Rent-to-Own, to'lovlar yoki mulk haqida so'rang. Mulk sahifasida bo'lsangiz, uning maydoni va narxini ham aytib beraman.",
    error: "Javob olishda xatolik yuz berdi. Birozdan so'ng qayta urinib ko'ring.",
    rateLimited: "Juda ko'p xabar yubordingiz. 5 daqiqadan so'ng qayta urinib ko'ring.",
    tooLong: 'Xabar 1000 belgidan oshmasligi kerak.',
    disclaimer: "AI javoblari ma'lumot uchun. Huquqiy masalalarda rieltor yoki yuristga murojaat qiling.",
    charCount: '{n}/1000',
  },
  faq: {
    greeting:
      "Salom! Sizga qanday yordam bera olaman? Ipoteka, ijara, e-auktsion, Rent-to-Own, ro'yxatdan o'tish, to'lovlar yoki narx baholash bo'yicha savol bering.",
    mortgage:
      "Ipoteka: mulk sahifasida \"Ipoteka\" tugmasini bosing yoki /ipoteka bo'limida hamkor banklarning shartlarini (stavka, muddat, boshlang'ich to'lov) solishtiring. Arizani onlayn yuborasiz, bank uni ko'rib chiqib dastlabki qarorni kabinetingizga yuboradi. Odatda boshlang'ich to'lov 20–30%, daromadingiz oylik to'lovdan kamida 2 baravar ko'p bo'lishi tavsiya etiladi.",
    r2o:
      "Rent-to-Own (ijara orqali egalik): mulkka hozir ko'chib o'tasiz va har oy to'lov qilasiz. To'lovning kelishilgan qismi mulk narxiga hisoblanadi, narx shartnomada qotiriladi. Muddat oxirida qolgan summani to'lab mulkni o'zingizga rasmiylashtirasiz. Takliflar: /rent-to-own.",
    auction:
      "E-auktsion: /auktsion bo'limida lotni tanlang, ro'yxatdan o'ting va garov pulini Payme yoki Click orqali to'lang. Shundan so'ng taklif bera olasiz; oxirgi daqiqalardagi taklif auktsion vaqtini uzaytiradi. G'olib belgilangan muddatda to'lovni amalga oshiradi, qolgan ishtirokchilarning garovi qaytariladi.",
    rent:
      "Ijara: /mulklar katalogida \"Ijara\" filtrini tanlang. Yoqqan mulk egasiga platforma ichida xabar yozing yoki ko'rish uchun uchrashuv belgilang. Shartnoma platformada tuziladi va e-imzo bilan imzolanadi.",
    registration:
      "Ro'yxatdan o'tish: /royxatdan-otish sahifasida rolingizni (xaridor, investor, rieltor, kompaniya yoki bank) tanlang, email va telefon raqamingizni kiriting. Xavfsizlik uchun profil sozlamalarida ikki bosqichli himoyani (2FA) yoqishingiz mumkin.",
    payments:
      "To'lovlar Payme va Click orqali amalga oshiriladi. Bitim summasi escrow hisobida saqlanadi va shartnoma ikki tomondan imzolangach sotuvchiga o'tkaziladi. Barcha to'lovlar va kvitansiyalar kabinetingizda ko'rinadi.",
    view3d:
      "3D ko'rinish: mulk sahifasida 3D model va 360° panoramani aylantirib, yaqinlashtirib ko'rishingiz mumkin. Modelda xonalar bo'yicha izohlar bor. Kichik qurilmalarda soddalashtirilgan model yuklanadi.",
    valuation:
      "Mulk narxini /narx-baholash sahifasida bepul baholashingiz mumkin: tur, hudud, maydon va xonalarni kiriting — AI o'xshash mulklar asosida taxminiy narx oralig'ini ko'rsatadi. Ma'lumot yetarli bo'lmasa, narx o'ylab topilmaydi.",
    investor:
      "Investorlar uchun: kabinetda portfel (joriy qiymat va o'sish), bozor tahlili, ROI kalkulyator, AI Kuzatuvchi (narx o'zgarsa xabar beradi) va fraksional mulk (boshqa investorlar bilan birga sotib olish) mavjud. Investor sifatida ro'yxatdan o'ting: /royxatdan-otish.",
    contact:
      "Biz bilan bog'lanish: /boglanish sahifasi yoki call-markaz (Du–Sha, 9:00–18:00). Murakkab yoki huquqiy savollar bo'yicha rieltor bilan maslahatlashing — /mulklar katalogidagi mulk sahifasidan agentga yozishingiz mumkin.",
    propertyArea: '{title}: maydoni {area} m², {rooms} xona{floor}.',
    propertyFloor: ', {floor}-qavat',
    propertyPrice: '{title} narxi: {price}.{mortgage}{r2o}',
    propertyMortgage: ' Ipoteka mavjud.',
    propertyR2o: ' Rent-to-Own orqali ham sotib olish mumkin.',
    unknown:
      "Kechirasiz, bu savolga aniq javob bera olmayman. Ipoteka, ijara, auktsion, Rent-to-Own, to'lovlar yoki narx baholash haqida so'rang. Mulk haqida so'rasangiz, uning sahifasida yozing. Murakkab savollar uchun rieltor bilan bog'laning: /boglanish.",
  },
}

export default messages
