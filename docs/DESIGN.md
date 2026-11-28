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
| `accent-soft` | `#fdebd2` | aksiya boʻlimi, xavfsizlik ogohlantirishi |
| `price` | `#0f743b` | chegirmadagi narx, "Omborda bor" |
| `block-red` | `#c4321d` | xato, toʻla yurakcha |
| footer | `#232347` | toʻq koʻk footer |

## Shriftlar

- **Source Serif 4** (400) — `h1`, katta sarlavhalar, yosh doiralari, logotip yozuvi.
- **Onest** — qolgan hammasi: matn 14–16px, boʻlim sarlavhalari (`h2`) 24px qalin.
- Ikkalasi `latin-ext` bilan: oʻzbekcha `ʻ` (U+02BB) va `ʼ` (U+02BC) toʻgʻri chiqadi.

## Komponentlar

- **Header** (`site-header.tsx`): logo · qidiruv (48px, `rounded-full`, 2px toʻq chegara, ichida
  toʻq sariq dumaloq tugma) · Kirish · yurakcha (sevimlilar) · savat. Ostida boʻlimlar qatori (telefonda suriladi).
- **Tugmalar** (`ui.tsx`): `rounded-full`; asosiy — `bg-ink` oq matn; ikkinchi darajali — oq, 2px toʻq chegara.
  Bosilganda biroz kattalashadi.
- **Mahsulot kartasi** (`product-card.tsx`): chegarasiz, kvadrat foto (`rounded-lg`), chap tepada
  "Chegirma" nishoni, oʻng tepada yurakcha (kompyuterda ustiga olib borilganda, telefonda doim).
  Ostida: nom (bir qator), reyting `4.5 ★★★★★ (2) · 3–7 yosh`, narx (chegirmada yashil) + eski narx + foiz.
- **Boʻlim kartochkalari** (`category-tiles.tsx`): 4:5 foto — boʻlimdagi birinchi mahsulot rasmi; rasm
  boʻlmasa rangli fon va bosh harf.
- **Yosh tanlovi** (`age-picker.tsx`): rangli doiralar ichida serif raqam.
- **Filtrlar** (katalog): pill tugmalar; tanlangan — toʻq.
- **Mahsulot sahifasi**: chapda galereya (kichik rasmlar ustun), oʻngda narx → nom → reyting →
  ombor → savat (toʻq pill) → sevimlilar (oq pill) → "Mahsulot haqida" → tavsif.

## Qoidalar

- Rang maʼnosiz bezak uchun ishlatilmaydi; yangi rang kerak boʻlsa — avval shu jadvalga.
- Faqat mavjud sahifaga havola (footer'da "Biz haqimizda" kabi boʻsh havola yoʻq).
- Matn kontrasti WCAG AA: `ink-soft` oq fonda 7:1, `paper` fonda 6.6:1, yashil narx oq fonda 5.9:1; savat/sevimlilar
  hisoblagichlari — `ink` fonda oq matn.
- Telefonda (375px) gorizontal scroll yoʻq — Playwright tekshiradi.
