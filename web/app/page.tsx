// Build paytida backend bo'lmasligi mumkin (CI, Docker): sahifa so'rovda chiziladi,
// katalog ma'lumoti esa fetch darajasida 60 s keshlanadi (lib/server-api.ts).
export const dynamic = "force-dynamic";

import Link from "next/link";
import { AgePicker } from "@/components/age-picker";
import { CategoryTiles } from "@/components/category-tiles";
import { Icon } from "@/components/icons";
import { ProductGrid, ProductImage } from "@/components/product-card";
import { ButtonLink } from "@/components/ui";
import { formatSum, paymentSummary, shippingSummary } from "@/lib/format";
import { serverApi, type Showcase } from "@/lib/server-api";
import type { Product } from "@/lib/types";

const TILE_TONES = ["bg-[#f8e1e7]", "bg-[#dcefe6]", "bg-[#e3e8f8]", "bg-[#f3ecd9]", "bg-[#e6f0f5]"];
const SHELF_MIN = 4;
const SHELF_SIZE = 5;

// Boʻlimlardan navbat bilan olinadi. Mahsulotlar partiya-partiya keladi: oddiy "soʻnggi 8 ta" bitta
// fonda suratga olingan deyarli bir xil kiyimlar boʻlib chiqardi va doʻkonda nima borligi bilinmasdi.
function mixed(showcase: Showcase): Product[] {
  const lists = [...showcase]
    .sort((a, b) => (b.category.product_count ?? 0) - (a.category.product_count ?? 0))
    .map(({ products }) => products.filter((product) => product.images.length > 0 && product.in_stock));
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat();
}

function SectionHeader({ title, href, link = "Hammasi" }: { title: string; href?: string; link?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
      {href && (
        <Link href={href} aria-label={`${title}: ${link}`} className="inline-flex shrink-0 items-center gap-1 rounded-full -my-1.5 py-3 pl-3 pr-1.5 text-sm md:my-0 md:py-1.5 font-semibold hover:bg-paper">
          {link}
          <Icon name="right" className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

function HeroPhoto({ product, tone, main = false }: { product?: Product; tone: string; main?: boolean }) {
  const place = main ? "col-span-2 row-span-2" : "";
  if (!product) return <div className={`aspect-square ${place} ${tone}`} />;
  return (
    <Link href={`/p/${product.slug}`} aria-label={product.title} className={`group relative overflow-hidden ${place}`}>
      <ProductImage src={product.images[0].url} alt="" eager sizes={main ? undefined : "(min-width: 1024px) 190px, 25vw"} className="aspect-square h-full w-full transition duration-500 group-hover:scale-105" />
      <span className={`absolute whitespace-nowrap rounded-full bg-white font-semibold shadow-[0_1px_4px_rgba(34,34,34,0.25)] ${main ? "bottom-3 left-3 px-3 py-1.5 text-sm" : "bottom-2 left-2 hidden px-2.5 py-1 text-xs sm:block"}`}>
        {formatSum(product.price)}
      </span>
    </Link>
  );
}

export default async function HomePage() {
  const [showcase, recent, shipping, methods] = await Promise.all([
    serverApi.showcase(),
    serverApi.products("limit=48&sort=newest"),
    serverApi.shipping(),
    serverApi.paymentMethods(),
  ]);
  const mix = mixed(showcase);
  const hero = mix.slice(0, 5);
  // Fotoli mahsulot kam boʻlsa (yangi doʻkon) — oddiy soʻnggi mahsulotlar.
  const fresh = mix.length >= 15 ? mix.slice(5, 15) : recent.items.slice(0, 10);
  // Chegirmalar soʻnggi 48 tadan tashqarida, boʻlim vitrinasida ham boʻlishi mumkin; har mahsulot bir marta.
  const discounted = [...new Map([...recent.items, ...showcase.flatMap(({ products }) => products)].map((product) => [product.id, product])).values()]
    .filter((product) => product.original_price && product.in_stock);
  const withPhoto = discounted.filter((product) => product.images.length > 0);
  const deals = (withPhoto.length ? withPhoto : discounted).slice(0, 4);
  const shelves = [...showcase]
    .filter(({ products }) => products.filter((product) => product.images.length > 0).length >= SHELF_MIN)
    .sort((a, b) => (b.category.product_count ?? 0) - (a.category.product_count ?? 0))
    .slice(0, 3);
  const payment = paymentSummary(methods);

  return (
    <div className="space-y-14 sm:space-y-20">
      <section className="grid overflow-hidden rounded-3xl bg-accent-soft lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col justify-center gap-5 px-6 py-8 sm:px-10 sm:py-10 lg:py-12">
          <h1 className="text-[34px] sm:text-5xl lg:text-[54px]">Bolangiz yoshiga mos kiyim, poyabzal va oʻyinchoqlar</h1>
          {payment && <p className="text-base text-ink/80">{payment}.</p>}
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/catalog">Katalogni koʻrish</ButtonLink>
            <a href="#yosh" className="inline-flex items-center rounded-full px-4 py-3 font-semibold underline-offset-4 hover:underline">Yosh boʻyicha tanlash</a>
          </div>
        </div>
        <div className="grid grid-cols-4 grid-rows-2 gap-1">
          {TILE_TONES.map((tone, i) => (
            <HeroPhoto key={hero[i]?.id ?? tone} product={hero[i]} tone={tone} main={i === 0} />
          ))}
        </div>
      </section>

      {showcase.length > 0 && (
        <section className="space-y-5">
          <SectionHeader title="Boʻlimlar" href="/catalog" />
          <CategoryTiles showcase={showcase} />
        </section>
      )}

      <section id="yosh" className="scroll-mt-28 space-y-6">
        <h2 className="text-xl font-bold sm:text-2xl">Bolangiz necha yoshda?</h2>
        <AgePicker />
      </section>

      {deals.length > 0 && (
        <section className="grid gap-6 rounded-3xl bg-accent-soft/60 p-4 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:items-center lg:gap-8">
          <div>
            <h2 className="font-display text-3xl">Chegirmadagi mahsulotlar</h2>
            <p className="mt-2 text-ink-soft">Eski narxi chizilgan — chegirma narxda koʻrsatilgan.</p>
          </div>
          <ProductGrid products={deals} row={4} />
        </section>
      )}

      <section className="space-y-5">
        <SectionHeader title="Yangi kelganlar" href="/catalog" />
        {fresh.length ? <ProductGrid products={fresh} row={fresh.length <= SHELF_SIZE ? 5 : undefined} wide /> : <p className="text-ink-soft">Mahsulotlar tez orada qoʻshiladi.</p>}
      </section>

      {shelves.map(({ category, products }) => {
        // Yuqorida koʻrsatilganlari takrorlanmaydi.
        const shown = new Set([...hero, ...fresh].map((product) => product.id));
        const rest = products.filter((product) => !shown.has(product.id) && product.images.length > 0);
        if (rest.length < SHELF_MIN) return null;
        return (
          <section key={category.id} className="space-y-5">
            <SectionHeader title={category.name} href={`/catalog?category=${category.slug}`} link={category.product_count ? `Hammasi (${category.product_count})` : undefined} />
            <ProductGrid products={rest.slice(0, SHELF_SIZE)} row={5} />
          </section>
        );
      })}

      <section className="grid gap-6 rounded-3xl bg-paper p-6 sm:grid-cols-3 sm:p-10">
        {([
          ["truck", shippingSummary(shipping), "Yakuniy summani buyurtma berishdan oldin koʻrasiz."],
          ["box", "Holatini kuzating", "Buyurtma yigʻilgani va yoʻlga chiqqanini profilingizda koʻrasiz."],
          ["phone", "Kirish — SMS kod bilan", "Parol shart emas: telefon raqamingizga kod keladi."],
        ] as const).map(([icon, title, text]) => (
          <div key={title} className="flex gap-4 sm:flex-col sm:gap-3">
            <Icon name={icon} className="h-8 w-8 shrink-0" />
            <div>
              <h3 className="font-display text-xl">{title}</h3>
              <p className="mt-1 text-sm text-ink-soft">{text}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
