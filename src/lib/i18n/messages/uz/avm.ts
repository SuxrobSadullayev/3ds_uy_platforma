// Owned by the avm module. ru/en must have the same shape.
const messages = {
  title: 'AI narx baholash',
  subtitle: "Mulk parametrlarini kiriting — platformadagi o'xshash mulklar asosida bozor qiymatini hisoblaymiz.",
  form: {
    type: 'Mulk turi',
    region: 'Viloyat',
    district: 'Tuman',
    districtHint: "Tuman nomini yozing yoki ro'yxatdan tanlang",
    area: 'Maydon, m²',
    rooms: 'Xonalar soni',
    floor: 'Qavat',
    totalFloors: 'Binoning qavatlari',
    yearBuilt: 'Qurilgan yili',
    optional: 'ixtiyoriy',
    submit: 'Baholash',
    choose: 'Tanlang',
  },
  result: {
    title: 'Taxminiy bozor qiymati',
    range: 'Oraliq: {low} — {high}',
    perM2: "1 m² uchun: {value}",
    confidence: 'Ishonchlilik: {value}%',
    confidenceHigh: 'Yuqori ishonch',
    confidenceMedium: "O'rtacha ishonch",
    confidenceLow: 'Past ishonch',
    sample: '{n} ta taqqoslanadigan mulk asosida',
    comparables: "O'xshash mulklar",
    noData: "Baholash uchun ma'lumot yetarli emas",
    noDataText: "Bu hududda shu turdagi kamida 3 ta taqqoslanadigan mulk topilmadi. Taxminiy narx o'ylab topilmaydi — boshqa parametrlarni sinab ko'ring yoki rieltor bilan bog'laning.",
    disclaimer:
      "Baholash avtomatik model (taqqoslanadigan savdolar + regressiya) natijasi bo'lib, rasmiy baholash hujjati emas. Aniq qiymat uchun litsenziyalangan baholovchiga murojaat qiling.",
    rateLimited: "So'rovlar soni oshib ketdi. Birozdan so'ng qayta urinib ko'ring.",
  },
  notes: {
    scope_region: "Tumanda ma'lumot kam — viloyat bo'yicha taqqoslandi",
    scope_national: "Hududda ma'lumot kam — butun mamlakat bo'yicha taqqoslandi",
    outliers_removed: "Keskin farq qiluvchi e'lonlar hisobdan chiqarildi",
    ridge_blended: "Regressiya modeli bilan o'zaro tekshirildi",
    ridge_rejected: "Regressiya modeli natijasi juda farq qilgani uchun hisobga olinmadi",
    floor_adjusted: 'Birinchi/oxirgi qavat tuzatmasi qo\'llandi',
    age_adjusted: 'Bino yoshi tuzatmasi qo\'llandi',
  },
  property: {
    title: 'AI baholash',
    fair: "Narx bozor qiymatiga mos",
    above: "Narx bozor qiymatidan {p}% yuqori",
    below: "Narx bozor qiymatidan {p}% past",
  },
}

export default messages
