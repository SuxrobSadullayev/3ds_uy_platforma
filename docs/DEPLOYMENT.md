# Production'ga chiqarish

## 1. Server

- Ubuntu 24.04 LTS, kamida 2 vCPU / 4 GB RAM / 40 GB SSD (3D modellar S3'da saqlansa).
- Docker Engine + Compose plugin.
- Domen A-yozuvi server IP manziliga yo'naltirilgan bo'lsin, 80 va 443 portlar ochiq bo'lsin.
- O'zbekistonda shaxsiy ma'lumotlarni lokalizatsiya qilish talabi (ZRU-547, 27¹-modda) bor: fuqarolarning shaxsiy ma'lumotlari saqlanadigan baza O'zbekiston hududidagi serverda bo'lishi kerak (masalan, UZINFOCOM, Beeline Cloud, Uztelecom data-markazlari).

## 2. Muhit o'zgaruvchilari (`.env.production`)

| O'zgaruvchi | Majburiy | Izoh |
|---|---|---|
| `DOMAIN` | ha | masalan `3dmulk.uz` (Caddy sertifikatni o'zi oladi) |
| `APP_URL` | ha | `https://3dmulk.uz` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | ha | kuchli parol: `openssl rand -base64 32` |
| `AUTH_SECRET` | ha | `openssl rand -base64 48`. **O'zgartirilsa shifrlangan 2FA/KYC ma'lumotlari o'qilmay qoladi** — xavfsiz joyda zaxiralang |
| `CRON_SECRET` | ha | `openssl rand -hex 32` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | birinchi ishga tushirishda | birinchi super admin. Kirgandan keyin parolni almashtiring va 2FA ni yoqing |
| `STORAGE_DRIVER` | ha | `s3` tavsiya etiladi; `local` bo'lsa fayllar `uploads` volume'ida saqlanadi |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | s3 da | MinIO / R2 / AWS |
| `S3_PUBLIC_URL` | ixtiyoriy | `media/` prefiksi uchun CDN manzili (masalan Cloudflare). Bucket'da faqat `media/*` ommaviy, `kyc/`, `chat/`, `docs/` yopiq bo'lsin |
| `PAYME_MERCHANT_ID`, `PAYME_SECRET_KEY` | to'lov uchun | Payme kabinetida endpoint: `https://DOMAIN/api/payments/payme` |
| `CLICK_SERVICE_ID`, `CLICK_MERCHANT_ID`, `CLICK_SECRET_KEY` | to'lov uchun | Prepare: `https://DOMAIN/api/payments/click/prepare`, Complete: `.../click/complete` |
| `ESKIZ_EMAIL`, `ESKIZ_PASSWORD` | SMS uchun | bo'sh bo'lsa SMS faqat logga yoziladi |
| `RESEND_API_KEY`, `EMAIL_FROM` | email uchun | bo'sh bo'lsa email faqat logga yoziladi |
| `GOOGLE_GENERATIVE_AI_API_KEY` | ixtiyoriy | AI yordamchi uchun. Bo'sh bo'lsa FAQ rejimida ishlaydi |
| `EIMZO_SERVER_URL` | ixtiyoriy | E-IMZO server (PKCS#7 tekshiruvi). Bo'sh bo'lsa faqat platforma imzosi ishlaydi |

Production'da test to'lov shlyuzi o'chiq turadi. Uni yoqish uchun `ENABLE_TEST_PAYMENTS=true` kerak, lekin **production'da yoqmang**.

### S3 bucket sozlamalari (`STORAGE_DRIVER=s3`)

Brauzer katta fayllarni (3D model, video) to'g'ridan-to'g'ri S3 ga presigned PUT bilan yuklaydi:

- **CORS** (bucket va CDN uchun): `AllowedOrigins: [APP_URL]`, `AllowedMethods: [PUT, GET, HEAD]`, `AllowedHeaders: [Content-Type, Content-Length]`. GET ruxsati bo'lmasa, WebGL 3D model va panoramalarni yuklay olmaydi.
- **Lifecycle**: yuklangan, lekin tasdiqlanmagan fayllarni tozalash uchun `media/` prefiksida eski versiyalar va tugallanmagan multipart yuklashlarni 1 kunda o'chirish qoidasini qo'ying.
- `.gltf` fayllar o'z ichiga hamma narsani olgan (embedded) bo'lishi kerak. `.obj` va `.dwg` hozircha qabul qilinmaydi, avval `.glb` ga konvertatsiya qiling.

## 3. Ishga tushirish

```bash
git clone <repo> && cd <repo>
cp .env.example .env.production && nano .env.production
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml logs -f migrator app
curl -fsS https://DOMAIN/api/health
```

`migrator` servisi migratsiyalarni qo'llaydi va super adminni yaratadi, keyin to'xtaydi.
`app` faqat migrator muvaffaqiyatli tugagandan keyin ishga tushadi.

## 4. Yangilash

```bash
git pull
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

Migratsiyalar har doim yangi kod ishga tushishidan oldin qo'llanadi. Migratsiyalar faqat qo'shimcha
(additive) bo'lishi kerak: ustunni o'chirish yoki nomini o'zgartirish ikki relizda bajariladi.

## 5. Zaxira va tiklash

`backup` servisi har kuni `pg_dump -Fc` oladi va 30 kundan eski nusxalarni o'chiradi (`backups` volume).
Nusxalarni boshqa joyga (S3 yoki boshqa server) ham ko'chirib turing:

```bash
docker compose -f docker-compose.prod.yml exec backup ls -lh /backups
# tiklash:
docker compose -f docker-compose.prod.yml exec -T db pg_restore -U $POSTGRES_USER -d $POSTGRES_DB --clean --if-exists < mulk-YYYYMMDD-HHMM.dump
```

## 6. Monitoring

- `GET /api/health`: DB ishlayotganini tekshiradi (200 yoki 503). UptimeRobot / Better Stack bilan kuzatib boring.
- `docker compose logs app`: server xatolari (`[action]`, `[cron]`, `[notify]` prefikslari bilan).
- Cloudflare proxy (TZ 6.2, DDoS himoyasi): DNS'ni Cloudflare'ga o'tkazing, SSL rejimi "Full (strict)".
  Cloudflare ishlatilsa, `deploy/Caddyfile` da `X-Real-IP` uchun `{http.request.header.CF-Connecting-IP}` dan foydalaning.

## 7. Masshtablash

App stateless: sessiyalar, rate limit va real-time (LISTEN/NOTIFY) PostgreSQL'da ishlaydi.
Shuning uchun bir nechta `app` replikasini load balancer ortida ishga tushirish mumkin. Bu holda:
`STORAGE_DRIVER=s3` majburiy, `cron` bitta nusxada qoladi, PostgreSQL uchun managed servis yoki
read-replica tavsiya etiladi.

## 8. Ishga tushirishdan oldingi checklist

- [ ] `.env.production` dagi barcha sirlar yangi va noyob, repoga commit qilinmagan
- [ ] Birinchi kirishdan keyin super admin parolini almashtirib, 2FA ni yoqdingiz
- [ ] Payme/Click kabinetlarida endpoint URL va kalitlar sozlandi, sandbox'da test to'lov o'tdi
- [ ] Eskiz SMS shabloni tasdiqlandi (Eskiz moderatsiyasi)
- [ ] `/shartlar` va `/maxfiylik` matnlari yurist tomonidan tekshirildi
- [ ] Backup'dan tiklash bir marta sinab ko'rildi
- [ ] Penetration test o'tkazildi (TZ 6.2 bo'yicha har 6 oyda)

## Railway (PaaS) orqali

Image o'sha `Dockerfile` dan yig'iladi (oxirgi bosqich — `runner`). Railway servis sozlamalari:

| Sozlama | Qiymat |
|---|---|
| Pre-deploy command | `node ops/migrate.mjs && node ops/seed.mjs` |
| Custom start command | `sh ops/start.sh` |
| Healthcheck path | `/api/health` |
| Volume | `/app/uploads` (fayllar saqlanishi uchun) |

O'zgaruvchilar: `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `AUTH_SECRET`, `CRON_SECRET`, `INTERNAL_CRON=true`
(alohida cron servisi o'rniga ilova o'zi har daqiqada `/api/cron` ni chaqiradi), `APP_URL=https://<domen>`,
`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `RAILWAY_RUN_UID=0` (volume'ga yozish uchun).
