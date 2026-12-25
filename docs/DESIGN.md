# INBOLA dizayn tili

Asos: qoʻl mehnati bozorlaridagi (Etsy) tuzilma — mahsulot fotosi birinchi oʻrinda, iliq oq fon,
katta yumaloq qidiruv, ixcham kartalar. Etsy brendi (logo, nom, rasm, shrift litsenziyasi) ishlatilmaydi —
faqat tamoyillar. Brend belgisi — oʻzimizning sariq kubik (`web/components/logo.tsx`).

Oʻlchov manbasi: Etsy bosh va qidiruv sahifalarining 2025–2026 arxiv nusxasi (web.archive.org),
brauzerda hisoblangan uslublar. Tokenlar: `web/app/globals.css`.

## Ranglar — har biri bitta maʼno uchun

| Token | Qiymat | Qayerda |
|---|---|---|
| `ink` | `#222222` | asosiy matn, asosiy tugma (toʻq pill) |
| `ink-soft` | `#595959` | ikkinchi darajali matn, eski narx |
| `paper` | `#faf8f5` | iliq fon: boʻsh holat, hover, rasm oʻrni |
| `line` | `#e1e3df` | ingichka ajratgichlar |
| `accent` | `#e8590c` | qidiruv tugmasi (ikonka, 3:1). Kichik matn foni emas — oq matn bilan AA'ga yetmaydi |
| `accent-soft` | `#fdebd2` | bosh ekran paneli, aksiya boʻlimi, xavfsizlik ogohlantirishi |
| `price` | `#0f743b` | chegirmadagi narx, "Omborda bor" |
| `block-red` | `#c4321d` | xato, toʻla yurakcha |
| footer | `#232347` | toʻq koʻk footer |

## Shriftlar

- **Source Serif 4** (400) — `h1`, katta sarlavhalar, yosh doiralari, logotip yozuvi.
- **Onest** — qolgan hammasi: matn 14–16px, boʻlim sarlavhalari (`h2`) 24px qalin.
- Ikkalasi `latin-ext` bilan: oʻzbekcha `ʻ` (U+02BB) va `ʼ` (U+02BC) toʻgʻri chiqadi.

## Komponentlar

- **Header** (`site-header.tsx`): bitta qator, tepada yopishib turadi: logo · qidiruv (48px, `rounded-full`, 2px toʻq
  chegara, ichida toʻq sariq dumaloq tugma) · Kirish/ism · yurakcha · savat. Ostida boʻlimlar qatori — u sahifa bilan
  suriladi. Mahsuloti yoʻq boʻlim hech qayerda koʻrsatilmaydi (`hasProducts`).
- **Pastki menyu** (`mobile-tab-bar.tsx`): faqat telefonda. Mahsulot sahifasi, rasmiylashtirish va adminkada yoʻq —
  u yerda ekran pasti asosiy tugmaniki.
- **Bosh ekran** (`app/page.tsx`): `accent-soft` panel + turli boʻlimlardan 5 ta haqiqiy mahsulot fotosi narxi bilan.
- **Tugmalar** (`ui.tsx`): `rounded-full`; asosiy — `bg-ink` oq matn; ikkinchi darajali — oq, 2px toʻq chegara.
  Bosilganda biroz kattalashadi. Miqdor — `QuantityStepper` (− son +), tanlash roʻyxati emas.
- **Ikonkalar** (`icons.tsx`): bitta chiziqli toʻplam, `currentColor`. Emoji va boshqa toʻplam aralashtirilmaydi.
- **Mahsulot kartasi** (`product-card.tsx`): chegarasiz, kvadrat foto (`rounded-lg`), chap tepada
  "Chegirma" nishoni, oʻng tepada yurakcha (kompyuterda ustiga olib borilganda, telefonda doim).
  Ostida: narx (chegirmada yashil) + eski narx + `−23%`, nom (ikki qatorgacha), reyting va yosh. Birinchi ekrandagi
  rasmlar `eager`, qolgani `lazy`.
- **Boʻlim kartochkalari** (`category-tiles.tsx`): boʻlimdagi mahsulot fotosi; foto boʻlmasa rangli fon va boʻlim
  ikonkasi. Katalogda kichik dumaloq koʻrinishi.
- **Yosh tanlovi** (`age-picker.tsx`): rangli doiralar ichida serif raqam. Yosh yozuvi faqat `ageLabel` orqali:
  2 yoshgacha oylarda (`3–18 oy`), keyin yoshda (`2,5 yosh`).
- **Filtrlar** (katalog): pill tugmalar; tanlangan — toʻq. Qoʻllangan filtrlar ustida alohida olib tashlanadigan
  yorliqlar; tartib tanlanishi bilan qoʻllanadi. Hech narsa topilmasa — ommabop mahsulotlar.
- **Mahsulot sahifasi**: chapda galereya (kichik rasmlar ustun, surish, strelkalar, `1 / 5`, bosilsa toʻliq ekran),
  oʻngda narx → nom → reyting va ombor → miqdor va savat (toʻq pill) → sevimlilar (oq pill) → yetkazish va toʻlov
  shartlari (serverdan) → "Mahsulot haqida" → tavsif. Pastda sharhlar taqsimoti va oʻxshash mahsulotlar.
  Telefonda savat tugmasi ekrandan chiqsa, pastda yopishqoq panel paydo boʻladi.
- **Buyurtma holati** (`order-status.tsx`): chiziq bilan ulangan 5 ta doira; oʻtilgani toʻq va belgili.
- **Tasdiqlash oynasi** (`confirm-dialog.tsx`, `useConfirm()`): qaytarib boʻlmaydigan amal oldidan. Sarlavha — savol, ostida oqibati,
  tugmalar — «Ortga» (fokus shunda) va amal nomi. Brauzerning `confirm()` i ishlatilmaydi: Telegram va Instagram ichida u koʻrinmaydi.

## Qoidalar

- Rang maʼnosiz bezak uchun ishlatilmaydi; yangi rang kerak boʻlsa — avval shu jadvalga.
- Faqat mavjud sahifaga havola (footer'da "Biz haqimizda" kabi boʻsh havola yoʻq).
- Matn kontrasti WCAG AA: `ink-soft` oq fonda 7:1, `paper` fonda 6.6:1, yashil narx oq fonda 5.9:1; savat/sevimlilar
  hisoblagichlari — `ink` fonda oq matn.
- Telefonda (375px) gorizontal scroll yoʻq — Playwright tekshiradi.
