import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/add-to-cart";
import { FavoriteButton } from "@/components/favorite-button";
import { ProductGallery } from "@/components/product-gallery";
import { Stars } from "@/components/product-card";
import { Reviews } from "@/components/reviews";
import { ageLabel, formatSum } from "@/lib/format";
import { serverApi } from "@/lib/server-api";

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

export default async function ProductPage(props: PageProps<"/p/[slug]">) {
  const { slug } = await props.params;
  const product = await serverApi.product(slug);
  if (!product) notFound();
  const age = ageLabel(product.recommended_age_min, product.recommended_age_max);
  const [reviews, stats] = await Promise.all([serverApi.reviews(product.id), serverApi.reviewStats(product.id)]);

  return (
    <div className="space-y-14">
      {product.category && (
        <nav aria-label="Yoʻl" className="text-sm text-ink-soft">
          <Link href="/catalog" className="hover:underline">Katalog</Link>
          <span aria-hidden="true"> / </span>
          <Link href={`/catalog?category=${product.category.slug}`} className="hover:underline">{product.category.name}</Link>
        </nav>
      )}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
        <ProductGallery images={product.images} title={product.title} />
        <div className="space-y-5 lg:sticky lg:top-40 lg:self-start">
          <div>
            <p className={`text-3xl font-semibold ${product.original_price ? "text-price" : ""}`}>{formatSum(product.price)}</p>
            {product.original_price && (
              <p className="mt-1 text-sm text-ink-soft">
                <span className="line-through">{formatSum(product.original_price)}</span> ({product.discount_percentage}% chegirma)
              </p>
            )}
          </div>
          <h1 className="font-sans text-xl leading-snug sm:text-2xl">{product.title}</h1>
          {stats && stats.count > 0 && (
            <a href="#reviews-title" className="inline-flex items-center gap-2 text-sm hover:underline">
              <span className="font-semibold">{stats.average}</span>
              <Stars value={stats.average ?? 0} />
              <span className="text-ink-soft">({stats.count} ta sharh)</span>
            </a>
          )}
          <p className={`text-sm font-semibold ${product.in_stock ? "text-block-green" : "text-ink-soft"}`}>{product.in_stock ? "Omborda bor" : "Hozircha sotuvda yoʻq"}</p>
          <AddToCart productId={product.id} inStock={product.in_stock} min={product.min_order_quantity} max={product.max_order_quantity} />
          <FavoriteButton productId={product.id} title={product.title} variant="full" />

          <section className="border-t border-line pt-5">
            <h2 className="mb-3 text-base font-semibold">Mahsulot haqida</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              {age && (<><dt className="text-ink-soft">Yosh</dt><dd>{age}</dd></>)}
              {product.brand && (<><dt className="text-ink-soft">Brend</dt><dd>{product.brand.name}</dd></>)}
              {product.material && (<><dt className="text-ink-soft">Material</dt><dd>{product.material}</dd></>)}
              {product.category && (<><dt className="text-ink-soft">Boʻlim</dt><dd>{product.category.name}</dd></>)}
            </dl>
          </section>

          {(product.choking_hazard || product.safety_warnings) && (
            <div className="rounded-xl bg-accent-soft p-4 text-sm">
              <h2 className="mb-1 text-base font-semibold">Xavfsizlik</h2>
              {product.choking_hazard && <p>Mayda qismlar bor — 3 yoshgacha bolalarga bermang.</p>}
              {product.safety_warnings && <p>{product.safety_warnings}</p>}
            </div>
          )}

          <section className="border-t border-line pt-5">
            <h2 className="mb-2 text-base font-semibold">Tavsif</h2>
            <div className="max-w-prose whitespace-pre-line text-sm leading-relaxed">{product.description}</div>
          </section>
        </div>
      </div>
      <Reviews productId={product.id} initial={reviews?.items ?? []} stats={stats ?? { average: null, count: 0, distribution: {} }} />
    </div>
  );
}
