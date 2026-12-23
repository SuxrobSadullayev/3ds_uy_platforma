# 3D MULK — O'zbekistonning 3D ko'chmas mulk platformasi

Sotish, ijara, davlat mulki e-auktsioni, investitsiya va Rent-to-Own uchun yagona platforma:
3D model va 360° tur, AI narx baholash (AVM), AI Match tavsiyalar, o'zbek tilidagi AI yordamchi,
7 ta rol kabineti, escrow to'lovlar (Payme / Click), hujjat generatsiyasi va imzolash.

Mahsulot talablari: `3D_Mulk_Platformasi_TZ_v1.0 (1).docx` (TZ v1.0).

## Texnologiyalar

| Qatlam | Texnologiya |
|---|---|
| Web | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript strict |
| UI | Tailwind CSS v4, dark/light rejim, WCAG 2.1 AA, uz / ru / en tillari |
| 3D | three.js + @react-three/fiber + drei (.glb/.gltf), 360° panorama, Matterport/CloudPano embed |
| Ma'lumotlar bazasi | PostgreSQL 17 + Drizzle ORM (SQL migratsiyalar `drizzle/` papkasida) |
| Real-time | Server-Sent Events + PostgreSQL LISTEN/NOTIFY (auktsion, chat); bir nechta instansiyada ishlaydi |
| Fayllar | S3-mos storage (AWS S3 / MinIO / Cloudflare R2), devda lokal disk |
| Xarita | Leaflet + OpenStreetMap |
| To'lov | Payme Merchant API, Click SHOP API (+ prod bo'lmagan muhitda test shlyuz) |
| Bildirishnoma | In-app + SMS (Eskiz.uz) + email (Resend) |
| AI | AVM: o'xshash mulklar (comparables) + ridge regressiya; yordamchi: Gemini (kalit bo'lmasa FAQ rejimi) |

## Xavfsizlik

- Parollar argon2id bilan xeshlanadi. Sessiyalar opaque token sifatida saqlanadi: bazada faqat sha256 xeshi turadi, cookie httpOnly + Secure + SameSite=Lax. Sessiyani bekor qilish mumkin, muddati o'zi uzayadi (sliding expiry).
- 2FA: TOTP (Google Authenticator), maxfiy kalit AES-256-GCM bilan shifrlangan.
- RBAC: har bir sahifa va amal serverda rol va egalik bo'yicha tekshiriladi. `super_admin` hamma joyga kira oladi.
- KYC hujjat raqamlari AES-256-GCM bilan shifrlanadi. Admin raqamni ko'rganda bu audit logga yoziladi.
- Audit log: kim, qachon, qaysi IP dan, qanday amal bajargani.
- Rate limiting (PostgreSQL asosida): login, ro'yxatdan o'tish, bid, chat, AI va boshqalar.
- CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy kabi xavfsizlik headerlari (`next.config.ts`).
- Yuklangan fayllar: tur, hajm va magic-bytes tekshiriladi. SVG sandbox CSP bilan beriladi. Maxfiy fayllar faqat imzolangan, muddatli URL orqali ochiladi.
- Pul summalari bigint (butun so'm) ko'rinishida saqlanadi. Narx va summalar har doim serverda bazadan qayta o'qiladi.

## Lokal ishga tushirish

Talablar: Node.js 22+, Docker.

```bash
cp .env.example .env            # AUTH_SECRET, CRON_SECRET, SEED_ADMIN_* ni to'ldiring
docker compose up -d db         # PostgreSQL :5434 portda (MinIO kerak bo'lsa: docker compose up -d)
npm ci
npm run db:migrate
SEED_DEMO=true SEED_DEMO_PASSWORD='Demo12345!' npm run db:seed   # demo ma'lumotlar (ixtiyoriy)
npm run dev                     # http://localhost:3000
```

Seed har doim `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` dan super adminni yaratadi.
`SEED_DEMO=true` bilan har bir rol uchun demo foydalanuvchi va demo ma'lumotlar qo'shiladi.
Loginlar seed oxirida chiqariladi.

Davriy ishlar (auktsion holatlari, narx kuzatuvi, R2O muddatlari, saqlangan qidiruvlar) uchun:
```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron
```

## Tekshiruvlar

```bash
npm run typecheck   # tsc --noEmit (strict)
npm run lint        # eslint
npm test            # vitest unit testlar
npm run build && npm run test:e2e   # Playwright smoke (desktop + mobil)
```

CI (`.github/workflows/ci.yml`) har bir push'da quyidagilarni bajaradi: typecheck, lint, unit test,
migratsiya, schema↔migratsiya sinxronligi, build, seed, e2e va Docker image build.

## Production

To'liq qo'llanma: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Qisqacha:

```bash
cp .env.example .env.production   # barcha qiymatlarni to'ldiring (DOMAIN, POSTGRES_*, AUTH_SECRET, ...)
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

Stek tarkibi: Caddy (avtomatik HTTPS, TLS 1.3), app (Next.js standalone, non-root), PostgreSQL,
migrator (bir martalik), cron (har daqiqa), backup (kunlik `pg_dump`, 30 kun saqlanadi).

## Loyiha tuzilmasi

```
src/app/            Sahifalar va API (o'zbekcha URL: /mulklar, /auktsion, /kompaniya, ...)
src/components/     UI kit (ui/), layout, modul komponentlari
src/server/<modul>/ Server actions, queries, jobs
src/lib/            DB sxema, auth, i18n, servislar (storage, to'lov, bildirishnoma), sof logika
drizzle/            SQL migratsiyalar
scripts/            migrate, seed
tests/unit, tests/e2e
docs/               CONVENTIONS.md (dasturchilar uchun qoidalar), DEPLOYMENT.md
```

## Rollar va kabinetlar

| Rol | Kabinet |
|---|---|
| Super Admin | `/admin`: foydalanuvchilar, tashkilotlar, moderatsiya, KYC, tranzaksiyalar, sozlamalar, audit log, xabar yuborish, hisobotlar |
| Qurilish kompaniyasi | `/kompaniya`: e'lonlar (wizard, 3D/360/video yuklash), uchrashuvlar, tarif va premium |
| Xaridor | `/xaridor`: AI tavsiyalar, sevimlilar, saqlangan qidiruvlar, uchrashuvlar, bitimlar |
| Investor | `/investor`: portfel, bozor tahlili, AI kuzatuv, ROI kalkulyator, fraksional mulk |
| Rieltor | `/rieltor`: CRM, taqvim, biriktirilgan e'lonlar, komissiya, hisobot |
| Bank | `/bank`: ipoteka mahsulotlari, arizalar, qarorlar, hisobot |
| Davlat operatori | `/davlat-operator`: e-auktsion yaratish, boshqarish, yakunlash, hisobot |

## TZ bo'yicha keyingi bosqichlar (bu relizga kirmagan)

- iOS/Android native ilova (React Native). Hozircha veb ilova PWA sifatida ishlaydi (o'rnatish mumkin, offline rejim bor).
- AR rejimi va LiDAR baholash (TZ 4.3, v2.0).
- Kadastr va Soliq qo'mitasi API: ochiq API va shartnoma talab qilinadi. Hozircha kadastr raqami saqlanadi, moderator uni qo'lda tekshiradi.
- Uzum Pay: merchant shartnomasidan keyin qo'shiladi.
- Smart contract orqali dividend tarqatish (TZ 3.3, kelajak versiya).
