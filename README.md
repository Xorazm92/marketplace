# INBOLA · Bolalar mahsulotlari do‘koni

[Mahalliy demo](#mahalliy-demo) · [Testlar](#testlar) · [Hujjatlar](#hujjatlar) · [CI natijalari](https://github.com/Xorazm92/marketplace/actions/workflows/ci.yml)

Ota-onalar bola yoshiga mos o'yinchoq, kitob va buyumlarni topib, Payme, Click yoki
yetkazganda naqd to'lov bilan buyurtma beradigan onlayn do'kon. Admin panelda mahsulot,
zaxira va buyurtmalar boshqariladi.

| Papka | Nima |
|---|---|
| `backend-main/` | API: NestJS 11, Prisma 6, PostgreSQL. `/api/v1/...` |
| `web/` | Do'kon va admin panel: Next.js 16, React 19, Tailwind 4 |
| `deploy/`, `scripts/`, `docker-compose.prod.yml` | VPS deploy, zaxira, tiklash |
| `docs/` | Reja, sifat chegarasi, deploy, ICEBOX |

## Mahalliy demo

Talab: Node 22+, PostgreSQL 16 (yoki `docker compose up -d` — faqat Postgres).

```bash
# 1-terminal, loyiha ildizidan
cd backend-main
test -e .env || cp .env.example .env            # DATABASE_URL va secret'larni to'ldiring
npm ci
npx prisma generate
npx prisma migrate deploy
SEED_DEMO=true npm run seed     # hududlar, bo'limlar, demo mahsulotlar
# Admin panel kerak bo‘lsa, Bash orqali mahalliy hisob yarating
read -rp "Telefon (+998...): " ADMIN_PHONE
read -rsp "Admin paroli (kamida 12 belgi): " ADMIN_PASSWORD
echo
ADMIN_PHONE="$ADMIN_PHONE" ADMIN_PASSWORD="$ADMIN_PASSWORD" node create-admin.js
unset ADMIN_PASSWORD
npm run start:dev               # http://localhost:4000, Swagger: /api/docs

```

```bash
# 2-terminal, loyiha ildizidan
cd web
npm ci
API_URL=http://localhost:4000 npm run dev    # http://localhost:3000, admin: /admin
```

**Demoni tekshirish**

1. [Do‘konni oching](http://localhost:3000) va yosh bo‘yicha mahsulot tanlang.
2. Mahsulotni savatga qo‘shing. Miqdorni o‘zgartirib, jami summani tekshiring.
3. Mahalliy admin hisobini yaratgan bo‘lsangiz, [admin panelida](http://localhost:3000/admin) shu mahsulotning narxi va qoldig‘ini tekshiring.

Dev rejimda SMS yuborilmaydi — kirish kodi backend log'ida `[DEV SMS]` qatorida chiqadi.

## Mahsulotlarni ommaviy kiritish

```bash
cd backend-main && npm run build
node ../scripts/import-catalog.mjs katalog.json rasmlar/            # faqat tekshiradi
node ../scripts/import-catalog.mjs katalog.json rasmlar/ --commit   # lokal bazaga yozadi
```

Katalog shakli skript boshida yozilgan. Qayta yurgizish xavfsiz: SKU'si va rasmi bor mahsulotga tegilmaydi.
Katalog va rasmlar repoga qo'shilmaydi. Lokal do'konni serverga ko'chirish — [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), 5-bo'lim.

## Testlar

Buyruqlarni loyiha ildizidan bajaring. Qavslar har bir buyruqni alohida shell ichida bajaradi, shunda joriy papka o‘zgarmaydi.

```bash
(cd backend-main && npm test)
(cd web && npm run typecheck && npm run lint)
```

**E2E testlari bazadagi ma’lumotlarni o‘chiradi.** Oldindan ikkita alohida, bo‘sh PostgreSQL bazasi yarating. Har ikki baza nomi `_test` bilan tugashi kerak. Quyidagi namunaviy manzillarni mahalliy ulanishga moslang.

```bash
export TEST_DATABASE_URL=postgresql://localhost:5432/inbola_api_test
export E2E_DATABASE_URL=postgresql://localhost:5432/inbola_pw_test

(cd backend-main && npm run test:e2e)
(cd backend-main && npm run build) &&
  (cd web && npm run build && npx playwright install chromium && npx playwright test)
```

Hammasi bitta buyruq bilan (CI qadamlari bilan bir xil; reliz oldidan shu ishga tushiriladi):

```bash
bash scripts/verify-all.sh --docker
```

CI: `.github/workflows/ci.yml`.

## Hujjatlar

- [docs/plan/MVP_ROADMAP.md](docs/plan/MVP_ROADMAP.md) — review va bosqichlar
- [docs/QUALITY_BAR.md](docs/QUALITY_BAR.md) — o'lchanadigan tayyorlik holati
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — prod deploy, to'lov kabinetlari, zaxira, rollback
- [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) — reliz oldi/keyin qadamlar, tutun sinovi, birinchi 24 soat
- [docs/RUNBOOK.md](docs/RUNBOOK.md) — nosozlikda nima qilish (to'lov, baza, SMS, tiklash)
- [docs/PERMISSIONS.md](docs/PERMISSIONS.md) — admin rollari matritsasi
- [docs/ICEBOX.md](docs/ICEBOX.md) — olib tashlangan eski kod va uni qaytarish
- [AGENTS.md](AGENTS.md) — kod yozish qoidalari va tuzoqlar
