# INBOLA — bolalar mahsulotlari do'koni

Ota-onalar bola yoshiga mos o'yinchoq, kitob va buyumlarni topib, Payme, Click yoki
yetkazganda naqd to'lov bilan buyurtma beradigan onlayn do'kon. Admin panelda mahsulot,
zaxira va buyurtmalar boshqariladi.

| Papka | Nima |
|---|---|
| `backend-main/` | API: NestJS 11, Prisma 6, PostgreSQL. `/api/v1/...` |
| `web/` | Do'kon va admin panel: Next.js 16, React 19, Tailwind 4 |
| `deploy/`, `scripts/`, `docker-compose.prod.yml` | VPS deploy, zaxira, tiklash |
| `docs/` | Reja, sifat chegarasi, deploy, ICEBOX |

## Lokal ishga tushirish

Talab: Node 22+, PostgreSQL 16 (yoki `docker compose up -d` — faqat Postgres).

```bash
# Backend
cd backend-main
cp .env.example .env            # DATABASE_URL va secret'larni to'ldiring
npm ci
npx prisma migrate deploy
SEED_DEMO=true npm run seed     # hududlar, bo'limlar, demo mahsulotlar
ADMIN_PHONE=+998901234567 ADMIN_PASSWORD='kamida-12-belgi' node create-admin.js
npm run start:dev               # http://localhost:4000, Swagger: /api/docs

# Web (boshqa terminalda)
cd web
npm ci
API_URL=http://localhost:4000 npm run dev    # http://localhost:3000, admin: /admin
```

Dev rejimda SMS yuborilmaydi — kirish kodi backend log'ida `[DEV SMS]` qatorida chiqadi.

## Mahsulotlarni ommaviy kiritish

```bash
cd backend-main && npm run build
node ../scripts/import-catalog.mjs katalog.json rasmlar/            # faqat tekshiradi
node ../scripts/import-catalog.mjs katalog.json rasmlar/ --commit   # lokal bazaga yozadi
```

Katalog shakli skript boshida yozilgan. Qayta yurgizish xavfsiz: SKU'si va rasmi bor mahsulotga tegilmaydi.
Katalog va rasmlar repoga qo'shilmaydi.

## Testlar

```bash
cd backend-main && npm test                                              # unit
cd backend-main && TEST_DATABASE_URL=postgresql://.../nomi_test npm run test:e2e   # haqiqiy Postgres
cd web && npm run build && npx playwright test                          # brauzerda to'liq oqim
```

E2E testlar bazani tozalaydi, shuning uchun faqat nomi `_test` bilan tugaydigan bazada ishlaydi.

Hammasi bitta buyruq bilan (CI qadamlari bilan bir xil; reliz oldidan shu ishga tushiriladi):

```bash
TEST_DATABASE_URL=postgresql://.../nomi_test E2E_DATABASE_URL=postgresql://.../nomi_pw_test \
  bash scripts/verify-all.sh --docker
```

CI: `.github/workflows/ci.yml`.

## Hujjatlar

- `docs/plan/MVP_ROADMAP.md` — review va bosqichlar
- `docs/QUALITY_BAR.md` — o'lchanadigan tayyorlik holati
- `docs/DEPLOYMENT.md` — prod deploy, to'lov kabinetlari, zaxira, rollback
- `docs/RELEASE_CHECKLIST.md` — reliz oldi/keyin qadamlar, tutun sinovi, birinchi 24 soat
- `docs/RUNBOOK.md` — nosozlikda nima qilish (to'lov, baza, SMS, tiklash)
- `docs/PERMISSIONS.md` — admin rollari matritsasi
- `docs/ICEBOX.md` — olib tashlangan eski kod va uni qaytarish
- `AGENTS.md` — kod yozish qoidalari va tuzoqlar
