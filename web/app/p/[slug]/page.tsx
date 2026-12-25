import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/add-to-cart";
import { FavoriteButton } from "@/components/favorite-button";
import { Icon } from "@/components/icons";
import { ProductGallery } from "@/components/product-gallery";
import { ProductGrid, Stars } from "@/components/product-card";
import { Reviews } from "@/components/reviews";
import { tapArea, tapPadding } from "@/components/ui";
import { ageLabel, formatSum, paymentSummary, shippingSummary } from "@/lib/format";
import { serverApi } from "@/lib/server-api";
import type { Product } from "@/lib/types";

export async function generateMetadata(props: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await serverApi.product(slug);
  if (!product) return { title: "Topilmadi" };
  const description = product.short_description ?? undefined;
  // Mahsulot havolasi ulashilganda mahsulotning oʻz rasmi chiqadi; rasm boʻlmasa — doʻkonning umumiy rasmi.
  const image = product.images[0]?.url;
  return {
    title: product.title,
    description,
    openGraph: { type: "website", siteName: "INBOLA", locale: "uz_UZ", title: product.title, description, images: image
        ? [{ url: image, alt: product.title }]
        // Sahifa openGraph'ni oʻzi berganda ildizdagi opengraph-image.png meros boʻlmaydi — aniq koʻrsatiladi.
        : [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "INBOLA — bolalar uchun oʻyinchoq, kitob va kiyimlar" }] },
  };
}

const RELATED = 8;

// Avval shu boʻlimdan shu yoshga moslari, yetmasa — boʻlimning ommaboplari.
async function relatedTo(product: Product): Promise<Product[]> {
  if (!product.category) return [];
  const base = `category=${encodeURIComponent(product.category.slug)}&limit=${RELATED + 1}`;
  const { recommended_age_min: min, recommended_age_max: max } = product;
  const middle = max != null ? Math.floor(((min ?? 0) + max) / 2) : min;
  const lists = [...(middle != null ? [`${base}&age_months=${middle}`] : []), `${base}&sort=popular`];
  const found = new Map<number, Product>();
  for (const query of lists) {
    if (found.size >= RELATED) break;
    for (const item of (await serverApi.products(query)).items) if (item.id !== product.id) found.set(item.id, item);
  }
  return [...found.values()].slice(0, RELATED);
}

export default async function ProductPage(props: PageProps<"/p/[slug]">) {
  const { slug } = await props.params;
  const product = await serverApi.product(slug);
  if (!product) notFound();
  const [reviews, stats, shipping, methods, related] = await Promise.all([
    serverApi.reviews(product.id),
    serverApi.reviewStats(product.id),
    serverApi.shipping(),
    serverApi.paymentMethods(),
    relatedTo(product),
  ]);
  const payment = paymentSummary(methods);
  const details = [
    ["Yosh", ageLabel(product.recommended_age_min, product.recommended_age_max)],
    ["Brend", product.brand?.name],
    ["Material", product.material],
    ["Boʻlim", product.category?.name],
  ].filter(([, value]) => value);

  return (
    <div className="space-y-12 sm:space-y-16">
      <div className="space-y-4">
        {product.category && (
          <nav aria-label="Yoʻl" className="text-sm text-ink-soft">
            <Link href="/catalog" className={`${tapArea} hover:underline`}>Katalog</Link>
            <span aria-hidden="true"> / </span>
            <Link href={`/catalog?category=${product.category.slug}`} className={`${tapArea} hover:underline`}>{product.category.name}</Link>
          </nav>
        )}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
          <ProductGallery images={product.images} title={product.title} />
          <div className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div>
              <p className={`text-3xl font-bold ${product.original_price ? "text-price" : ""}`}>{formatSum(product.price)}</p>
              {product.original_price && (
                <p className="mt-1 text-sm text-ink-soft">
                  <span className="line-through">{formatSum(product.original_price)}</span> ({product.discount_percentage}% chegirma)
                </p>
              )}
            </div>
            <h1 className="font-sans text-xl leading-snug sm:text-2xl">{product.title}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              {stats && stats.count > 0 && (
                <a href="#reviews-title" className={`${tapPadding} inline-flex items-center gap-1.5 hover:underline`}>
                  <span className="font-semibold">{stats.average}</span>
                  <Stars value={stats.average ?? 0} />
                  <span className="text-ink-soft">({stats.count} ta sharh)</span>
                </a>
              )}
              <p className={`inline-flex items-center gap-1 font-semibold ${product.in_stock ? "text-price" : "text-ink-soft"}`}>
                {product.in_stock && <Icon name="check" className="h-4 w-4" />}
                {product.in_stock ? "Omborda bor" : "Hozircha sotuvda yoʻq"}
              </p>
            </div>
            <div className="space-y-3">
              <AddToCart productId={product.id} inStock={product.in_stock} min={product.min_order_quantity} max={product.max_order_quantity} price={formatSum(product.price)} />
              <FavoriteButton productId={product.id} title={product.title} variant="full" />
            </div>

            {(product.choking_hazard || product.safety_warnings) && (
              <div className="rounded-2xl bg-accent-soft p-4 text-sm">
                <h2 className="mb-1 text-base font-semibold">Xavfsizlik</h2>
                {product.choking_hazard && <p>Mayda qismlar bor — 3 yoshgacha bolalarga bermang.</p>}
                {product.safety_warnings && <p>{product.safety_warnings}</p>}
              </div>
            )}

            <ul className="space-y-3 rounded-2xl bg-paper p-4 text-sm">
              <li className="flex gap-3"><Icon name="truck" className="h-5 w-5 shrink-0" />{shippingSummary(shipping)}</li>
              {payment && <li className="flex gap-3"><Icon name="wallet" className="h-5 w-5 shrink-0" />{payment}</li>}
              <li className="pl-8"><Link href="/delivery" className={`${tapArea} font-semibold underline underline-offset-4`}>Yetkazish va toʻlov haqida</Link></li>
            </ul>

            {details.length > 0 && (
              <section className="border-t border-line pt-5">
                <h2 className="mb-3 text-base font-semibold">Mahsulot haqida</h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                  {details.map(([name, value]) => (
                    <div key={name} className="contents"><dt className="text-ink-soft">{name}</dt><dd>{value}</dd></div>
                  ))}
                </dl>
              </section>
            )}

            <section className="border-t border-line pt-5">
              <h2 className="mb-2 text-base font-semibold">Tavsif</h2>
              <div className="max-w-prose whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]">{product.description}</div>
            </section>
          </div>
        </div>
      </div>

      <Reviews productId={product.id} initial={reviews?.items ?? []} stats={stats ?? { average: null, count: 0, distribution: {} }} />

      {related.length > 0 && (
        <section className="space-y-5 border-t border-line pt-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold sm:text-2xl">Oʻxshash mahsulotlar</h2>
            <Link href={`/catalog?category=${product.category!.slug}`} className={`${tapPadding} inline-flex shrink-0 items-center gap-1 text-sm font-semibold hover:underline`}>Hammasi<Icon name="right" className="h-4 w-4" /></Link>
          </div>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
