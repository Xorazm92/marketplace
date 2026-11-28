// Build paytida backend bo'lmasligi mumkin (CI, Docker): sahifa so'rovda chiziladi,
// katalog ma'lumoti esa fetch darajasida 60 s keshlanadi (lib/server-api.ts).
export const dynamic = "force-dynamic";

import Link from "next/link";
import { AgePicker } from "@/components/age-picker";
import { CategoryTiles } from "@/components/category-tiles";
import { ProductGrid, ProductImage } from "@/components/product-card";
import { ButtonLink } from "@/components/ui";
import { formatSum } from "@/lib/format";
import { serverApi } from "@/lib/server-api";

const TILE_TONES = ["bg-[#fdebd2]", "bg-[#dcefe6]", "bg-[#e3e8f8]", "bg-[#f8e1e7]", "bg-[#f3ecd9]", "bg-[#e6f0f5]"];

export default async function HomePage() {
  const [recent, categories] = await Promise.all([serverApi.products("limit=48&sort=newest"), serverApi.categories()]);
  const items = recent.items;
  const withPhoto = items.filter((product) => product.images.length > 0);
  const collage = withPhoto.slice(0, 6);
  const spotlight = withPhoto.filter((product) => product.original_price).slice(0, 2);
  const deals = items.filter((product) => product.original_price && product.in_stock).slice(0, 8);

  return (
    <div className="space-y-16">
      {/* Kollaj + sarlavha: birinchi ekranda — mahsulotlarning oʻzi. */}
      <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="grid grid-cols-3 grid-rows-2 gap-1 overflow-hidden rounded-2xl">
          {Array.from({ length: 6 }, (_, i) => {
            const product = collage[i];
            return product ? (
              <Link key={product.id} href={`/p/${product.slug}`} className="group overflow-hidden" aria-label={product.title}>
                <ProductImage src={product.images[0].url} alt="" className="aspect-square h-full w-full transition duration-500 group-hover:scale-105" />
              </Link>
            ) : (
              <div key={i} className={`aspect-square ${TILE_TONES[i]}`} />
            );
          })}
        </div>
        <div className="flex flex-col gap-4">
          {spotlight.length > 0 && (
            <div className="hidden grid-cols-2 gap-3 lg:grid">
              {spotlight.map((product) => (
                <Link key={product.id} href={`/p/${product.slug}`} className="group relative overflow-hidden rounded-xl">
                  <ProductImage src={product.images[0].url} alt={product.title} className="aspect-square w-full transition duration-300 group-hover:scale-105" />
                  <span className="absolute bottom-2 left-2 whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-xs font-semibold shadow-[0_1px_4px_rgba(34,34,34,0.25)]">
                    {formatSum(product.price)}
                  </span>
                </Link>
              ))}
            </div>
          )}
          <div className="mt-auto space-y-5 py-2">
            <h1 className="text-4xl sm:text-5xl">Bola yoshiga mos oʻyinchoq, kitob va kiyimlar</h1>
            <p className="text-base text-ink-soft">Payme, Click orqali yoki yetkazganda naqd toʻlang.</p>
            <ButtonLink href="/catalog">Katalogni koʻrish</ButtonLink>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-bold">Bolangiz necha yoshda?</h2>
        <AgePicker />
      </section>

      {categories.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-2xl font-bold">Boʻlimlar</h2>
            <Link href="/catalog" className="rounded-full border-2 border-ink px-4 py-1.5 text-sm font-semibold hover:bg-paper">Hammasi</Link>
          </div>
          <CategoryTiles categories={categories} products={items} />
        </section>
      )}

      {deals.length > 0 && (
        <section className="space-y-6 rounded-2xl bg-accent-soft/60 p-5 sm:p-8">
          <div>
            <h2 className="font-display text-3xl">Chegirmadagi mahsulotlar</h2>
            <p className="mt-1 text-ink-soft">Eski narxi chizilgan — chegirma narxda koʻrsatilgan.</p>
          </div>
          <ProductGrid products={deals} />
        </section>
      )}

      <section className="space-y-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-2xl font-bold">Yangi kelganlar</h2>
          <Link href="/catalog" className="rounded-full border-2 border-ink px-4 py-1.5 text-sm font-semibold hover:bg-paper">Hammasini koʻrish</Link>
        </div>
        {items.length ? <ProductGrid products={items.slice(0, 8)} /> : <p className="text-ink-soft">Mahsulotlar tez orada qoʻshiladi.</p>}
      </section>

      <section className="grid gap-6 rounded-2xl bg-paper p-6 sm:grid-cols-3 sm:p-8">
        {[
          ["Payme, Click yoki naqd", "Buyurtmani onlayn toʻlang yoki yetkazganda naqd bering."],
          ["Holatini kuzating", "Buyurtma yigʻilgani va yoʻlga chiqqanini profilingizda koʻrasiz."],
          ["Kirish — SMS kod bilan", "Parol shart emas: telefon raqamingizga kod keladi."],
        ].map(([title, text]) => (
          <div key={title}>
            <h3 className="font-display text-xl">{title}</h3>
            <p className="mt-1 text-sm text-ink-soft">{text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
