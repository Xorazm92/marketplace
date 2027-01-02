# Deploy — VPS + Docker Compose

Bitta VPS'da: `postgres` + `backend` (NestJS) + `web` (Next.js) + `nginx` (TLS).
Fayllar: `docker-compose.prod.yml`, `deploy/nginx/default.conf.template`,
`scripts/setup-server.sh` (birinchi o'rnatish), `scripts/deploy.sh`, `scripts/smoke.sh`,
`scripts/backup.sh`, `scripts/restore.sh`.

> **Tekshirilganlik holati (2026-11-27).** Lokal mashinada `docker compose` (v5.8) bilan shu
> fayldagi to'liq stek ko'tarildi (o'z-o'zidan imzolangan sertifikat, 8080/8443 portlari):
> `deploy.sh` (birinchi va oddiy deploy), `seed:prod`, `create-admin.js`, `nginx -t`, tutun sinovi,
> `backup.sh` → buzish → `restore.sh` (baza va rasmlar aynan qaytdi). Shuningdek: nginx so'rov
> chegaralari, konteyner IP'si o'zgarganda o'zi tiklanish, baza uzilib-tiklanishi.
>
> **Tekshirilmadi:** haqiqiy VPS, domen, Let's Encrypt va certbot yangilanishi; Payme/Click
> sandbox; haqiqiy SMS. Birinchi deploy staging'da qilinsin — `docs/RELEASE_CHECKLIST.md`.
>
> Skriptlarni boshqa env fayl yoki override bilan sinash (standart — `.env.prod`):
> `ENV_FILE=/yo'l/env COMPOSE_OVERRIDE=/yo'l/override.yml COMPOSE_PROJECT_NAME=staging bash scripts/deploy.sh`

## 0. Tez yo'l: bitta skript

Talablar: Ubuntu 22.04/24.04, 2 GB RAM, 20 GB disk, 80 va 443 portlar ochiq, domen A-yozuvi server
IP'siga. Qo'l ostida: Eskiz email va paroli, admin telefoni va paroli (12+ belgi), yetkazish narxi;
bo'lsa — Payme/Click kalitlari.

```bash
sudo mkdir -p /opt/inbola && sudo chown "$USER" /opt/inbola
git clone https://github.com/Xorazm92/marketplace.git /opt/inbola && cd /opt/inbola
sudo bash scripts/setup-server.sh
```

Skript savol beradi, so'ng o'zi bajaradi: swap (xotira kam bo'lsa), Docker, `.env.prod` (secret'lar
tasodifiy), Let's Encrypt, deploy, hududlar va bo'limlar, birinchi admin, kunlik zaxira va sertifikat
cron'i, tutun sinovi. Yarmida uzilsa — qayta ishga tushiring. U tugagach 1- va 2-bo'limlar kerak emas:
ular shu qadamlarning qo'lda bajariladigan ko'rinishi.

**Javob xato kiritilgan bo'lsa.** Javoblar `.env.prod` da turadi, skript uni qayta so'ramaydi. Faylni
tahrirlang (`nano .env.prod`), so'ng:

- domen o'zgarsa — sertifikat olish uchun 80-port bo'shashi kerak: avval
  `docker compose -f docker-compose.prod.yml --env-file .env.prod stop nginx`, so'ng
  `sudo bash scripts/setup-server.sh` (yangi sertifikat oladi va nginx'ni qayta yoqadi);
- qolgan hammasi (Eskiz, Payme, Click, yetkazish narxi, telefon) — `bash scripts/deploy.sh`;
- `POSTGRES_PASSWORD` ni o'zgartirmang: baza birinchi ishga tushgandagi parol bilan yaratilgan;
- admin paroli bu faylda emas — `docs/RUNBOOK.md` §7.

CI (`server-setup`) buni har o'zgarishda toza Ubuntu'da boshidan oxirigacha o'tkazadi, tiklash bilan
birga. Faqat haqiqiy domen, Let's Encrypt, SMS va to'lov kalitlari u yerda sinalmaydi.

### Cloudflare tunneli (80/443 band yoki server NAT ortida)

Serverda boshqa loyiha ishlayotgan yoki tashqi IP bo'lmasa: do'kon faqat `127.0.0.1:18443` da turadi, tashqariga
`cloudflared` chiqaradi. Boshqa loyihaning nginx'i, bazasi va portlariga tegilmaydi.

1. O'rnatish (katalog tayyor bo'lsa — `CATALOG` bilan, bo'sh bazaga tiklanadi):

   ```bash
   sudo env TUNNEL=1 CATALOG=backups/kochirish bash scripts/setup-server.sh
   ```

   Rejim `.env.prod` dagi `COMPOSE_OVERRIDE` da qoladi: keyingi `deploy.sh`, `backup.sh`, `restore.sh` uni o'zi o'qiydi.
   Qo'lda `docker compose` ishlatilsa, `-f docker-compose.prod.yml -f docker-compose.tunnel.yml` ikkalasi ham berilsin.
2. Domen Cloudflare hisobida bo'lsin: dash.cloudflare.com → Add a domain, so'ng domen ro'yxatdan o'tgan joyda
   NS yozuvlarini Cloudflare ko'rsatgan ikkitasiga almashtiring.
3. Zero Trust → Networks → Tunnels → mavjud tunnel → Public hostname: `<domen>` → `HTTPS`, `localhost:18443`,
   TLS bo'limida **No TLS Verify** yoqilgan. Eski A-yozuv xalaqit bersa, uni o'chiring.
   `www.<domen>` ham kerak bo'lsa, xuddi shunday qo'shiladi: nginx uni asosiy domenga o'tkazadi.
4. `bash scripts/smoke.sh https://<domen>`.

Xaridor IP'si `CF-Connecting-IP` sarlavhasidan olinadi (`deploy/nginx/tunnel-realip.conf`), shuning uchun port tashqariga
ochilmasin. CI (`server-setup-tunnel`) bu rejimni 80/443 band mashinada sinaydi; Cloudflare tomoni u yerda sinalmaydi.

## 1. Server tayyorlash (qo'lda)
```bash
# Docker va compose plugin
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # qayta kiring

# Kod
sudo mkdir -p /opt/inbola && sudo chown $USER /opt/inbola
git clone <repo> /opt/inbola && cd /opt/inbola

# Maxfiy sozlamalar
cp .env.prod.example .env.prod && chmod 600 .env.prod
# .env.prod ni to'ldiring: har secret uchun `openssl rand -hex 32`
```

TLS sertifikat — nginx ishga tushishidan **oldin** (80-port bo'sh bo'lishi kerak):

```bash
sudo apt install -y certbot
sudo certbot certonly --standalone -d inbola.uz
sudo mkdir -p /var/www/certbot
# Avtomatik yangilash (nginx ishlab turganda webroot orqali):
echo '0 4 * * * certbot renew --webroot -w /var/www/certbot --quiet && docker compose -f /opt/inbola/docker-compose.prod.yml exec nginx nginx -s reload' | sudo crontab -
```

## 2. Birinchi deploy (qo'lda)

```bash
cd /opt/inbola
bash scripts/deploy.sh                    # build → migratsiya → ishga tushirish → /health
C="docker compose -f docker-compose.prod.yml --env-file .env.prod"
$C run --rm backend npm run seed:prod     # hududlar, bo'limlar, UZS (idempotent)
$C run --rm -e ADMIN_PHONE=+998... -e ADMIN_PASSWORD='<12+ belgi>' backend node create-admin.js
```

Keyin `https://<domen>/admin` ga kiring va mahsulotlarni qo'shing.

## 3. To'lov provayderlari

Kabinetlarda ko'rsatiladigan manzillar:

| Provayder | Sozlama | Qiymat |
|---|---|---|
| Payme | Endpoint URL | `https://<domen>/api/v1/payments/payme` |
| Payme | Hisob maydoni | `order_id` |
| Click | Prepare URL | `https://<domen>/api/v1/payments/click/prepare` |
| Click | Complete URL | `https://<domen>/api/v1/payments/click/complete` |

- **Payme sandbox:** `PAYME_CHECKOUT_URL=https://checkout.test.paycom.uz` va test kaliti bilan
  merchant.test.paycom.uz dagi barcha testlarni o'tkazing; keyin prod kalit va URL.
- **Click:** test rejimini Click menejeri yoqadi; summa so'mda keladi.
- **Uzum:** ulanmagan (`docs/ICEBOX.md`).
- `.env.prod` da provayder id'si bo'sh bo'lsa, u checkout'da ko'rinmaydi. Naqd to'lov —
  `CASH_ON_DELIVERY_ENABLED`.
- To'lov tasdiqlanmasdan oldin bekor qilingan buyurtmaga kelgan to'lovni server rad etadi
  (Payme `-31008`, Click `-9`) — pulni provayder qaytaradi. Sandbox'da shu holatni ham sinang:
  to'lovni boshlab, tasdiqlashdan oldin buyurtmani bekor qiling.

## 4. Oddiy deploy

```bash
cd /opt/inbola && git pull && bash scripts/deploy.sh
bash scripts/smoke.sh https://<domen>     # sahifalar, API, sarlavhalar, yopiq manzillar
```

`deploy.sh` har safar avval zaxira oladi; baza to'xtab qolgan bo'lsa, uni zaxira uchun ko'taradi, ko'tarilmasa
deploy to'xtaydi. Migratsiya faqat oldinga yuradi (`prisma migrate deploy`). `migrate dev`/`reset` prodda ishlatilmaydi.

## 5. Zaxira va tiklash

```bash
bash scripts/backup.sh     # backups/<vaqt>/db.dump + uploads.tar.gz, 14 kundan eskilari o'chadi
# Kunlik:
( crontab -l; echo '30 3 * * * cd /opt/inbola && bash scripts/backup.sh >> backups/backup.log 2>&1' ) | crontab -
```

- `pg_dump` yolg'iz o'zi yetarli emas: rasmlar `uploads` volume'da.
- Zaxirani serverdan tashqariga ham ko'chiring (masalan `rclone` bilan) — disk ishdan
  chiqsa, faqat mahalliy zaxira ham yo'qoladi.
- Zaxirada xaridorlarning telefoni va manzili bor: `backups/` ni faqat egasi o'qiy oladi. Tashqi nusxa ham
  ochiq papkada turmasin.
- **Tiklash sinovi** (QUALITY_BAR B1): staging'da `bash scripts/restore.sh backups/<vaqt>`,
  keyin buyurtma va rasmlar ochilishini tekshiring. Skriptning o'zini CI (`server-setup`) har o'zgarishda
  toza Ubuntu'da sinaydi; staging'da haqiqiy ma'lumot bilan hali o'tkazilmagan.

### Lokal do'konni serverga ko'chirish

Mahsulotlar kompyuterda kiritilgan bo'lsa (`scripts/import-catalog.mjs` faqat lokal bazaga yozadi), ular serverga
zaxira ko'rinishida o'tadi. **Serverdagi baza to'liq almashadi — faqat do'kon ochilishidan oldin**, buyurtma
yo'qligida. Lokal admin, xaridor va buyurtmalar ko'chmaydi.

1. Demo mahsulotlarni (`demo-1` … `demo-6`) lokal admin panelda yashiring, aks holda ular ham ko'chadi.
2. Serverda `setup-server.sh` tugagan bo'lsin. Lokal kod serverdagi bilan bir xil commit'da tursin.
3. Kompyuterda, loyiha ildizidan (Windows PowerShell; port va foydalanuvchi — `backend-main/.env` dagi):

   ```powershell
   mkdir ..\kochirish
   & "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe" -h 127.0.0.1 -p 5544 -U <foydalanuvchi> -d inbola_marketplace -Fc --no-owner --no-acl --exclude-table-data=admin --exclude-table-data=user --exclude-table-data=address --exclude-table-data=otp_verification --exclude-table-data=review --exclude-table-data='cart*' --exclude-table-data='wishlist*' --exclude-table-data='order*' -f ..\kochirish\db.dump
   tar -czf ..\kochirish\uploads.tar.gz -C backend-main/public uploads
   scp -r ..\kochirish <foydalanuvchi>@<server>:/opt/inbola/backups/
   ```

4. Serverda:

   ```bash
   bash scripts/restore.sh backups/kochirish
   sudo bash scripts/setup-server.sh     # admin jadvali bo'sh keldi: telefon va parolni qayta so'raydi
   ```

5. Saytda bir nechta mahsulot va rasmni oching, admin panelda sonini solishtiring.

2026-12-30 zaxirasi bilan butun yo'l lokal prod stekda (Docker, PG 16, nginx, o'zi imzolagan sertifikat) o'tkazilgan
(2027-01-02): deploy → `restore.sh` (18 s) → admin → `smoke.sh` toza; 3676 mahsulot, 7333 rasm, jadvallar aynan bir xil.
Haqiqiy serverda hali yurilmagan. Nusxa PG 16 `pg_dump` bilan olinsin: 17+ faylini serverdagi PG 16 o'qiy olmaydi.

## 6. Rollback

1. `git log` dan oldingi ishlagan commit'ni toping.
2. `git checkout <commit> && bash scripts/deploy.sh`.
3. Yangi versiya migratsiya qo'shgan bo'lsa: migratsiyalar oldinga mos (ustun qo'shish,
   `DROP` yo'q), eski kod yangi sxemada ishlaydi. Destruktiv migratsiya bo'lsa —
   `scripts/restore.sh` bilan deploy oldidagi zaxiraga qayting.

## 7. Kuzatuv

| Endpoint | Nima | Kim ishlatadi |
|---|---|---|
| `GET /health` | baza javob beradimi (`SELECT 1`); yo'q bo'lsa 503 | tashqi monitoring (nginx orqali ochiq), `deploy.sh`, Docker HEALTHCHECK |
| `GET /ready` | `/health` bilan bir xil | faqat ichki tarmoq (nginx tashqariga chiqarmaydi) |
| `GET /health/live` | jarayon tirikmi, bazaga tegmaydi | "qayta ishga tushirish kerakmi" savoli uchun |

- Stekda Redis yo'q: rate limit backend xotirasida, OTP byudjeti bazada.
- **Loglar:** prodda har satr — bitta JSON (`docker compose -f docker-compose.prod.yml logs -f backend`,
  20 MB × 5 aylanma). Hodisalar `message.event` bo'yicha qidiriladi:
  `order_created`, `order_paid`, `order_cancelled`, `payme`, `click`, `auth_login`, `admin_login`,
  `otp_limit`, `sms_failed`, `http_error`. Telefon niqoblangan (`+99890*****67`); parol, token, kod,
  to'lov kaliti va so'rov satri logga tushmaydi.
  Misol: `... logs backend | grep '"event":"payme"' | grep '"ok":false'`.
- **Xato kuzatuvi (Sentry va h.k.) ulanmagan.** Ulanish nuqtasi tayyor: `src/common/error-reporter.ts`
  (har 5xx shu yerdan o'tadi). SDK qo'shish — yangi bog'liqlik, egasining qarori.
- Tashqi monitoring (UptimeRobot va h.k.) har daqiqada `https://<domen>/health` ni tekshirsin.

## 8. Cheklovlar va chegaralar

- **So'rov chegaralari ikki qatlamda.** nginx (`deploy/nginx/default.conf.template`): bitta IP'dan
  API 20 so'rov/s (burst 60), sahifalar 10 so'rov/s (burst 40), Next'ning fon so'rovlari (prefetch) alohida
  30 so'rov/s (burst 100) — sahifa chegarasini yemasin; statik fayllar va to'lov
  callback'lari cheklanmaydi. Backend: kirish/OTP 5/daq, qolgan himoyalangan yo'llar 300/daq (IP).
  Ochiq katalog backend'da cheklanmaydi — web server SSR so'rovlarini bitta IP'dan yuboradi.
- Backend chegarasi xotirada: bitta `backend` konteyner uchun to'g'ri. Bir nechta instansiyaga
  o'tilsa, umumiy saqlagich (Redis) kerak bo'ladi.
- **OTP byudjeti** (`OTP_IP_PHONES_PER_HOUR`, `OTP_GLOBAL_PER_HOUR`, `OTP_GLOBAL_PER_DAY`): umumiy chegara
  tugasa hech kim kira olmaydi va logga `otp_limit` (`global_hour`/`global_day`) yoziladi —
  `docs/RUNBOOK.md`.
- `TRUST_PROXY_HEADERS=true` web konteynerida faqat oldida nginx turgani uchun yoqilgan.
- To'lanmagan onlayn buyurtmalarni bekor qiluvchi taymer ham backend ichida — bir nechta
  instansiyada u har birida ishlaydi (idempotent, lekin ortiqcha).
- Katalogga qo'shilgan mahsulot do'kon sahifasida 60 soniyagacha kechikib ko'rinadi (Next keshi). Mahsulotning
  o'z sahifasi keshlanmaydi: yangi narx va yashirish darhol kuchga kiradi.
- Baza ulanishlari hovuzi: Prisma standarti (CPU × 2 + 1). O'zgartirish — `DATABASE_URL` ga
  `?connection_limit=N` (`backend-main/.env.example`).
