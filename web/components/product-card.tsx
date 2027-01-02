import Image from "next/image";
import Link from "next/link";
import { ageLabel, formatSum } from "@/lib/format";
import type { Product } from "@/lib/types";
import { FavoriteButton } from "./favorite-button";
import { LinkPending } from "./link-pending";
import { LogoMark } from "./logo";

// Katalog kartasi. Telefonda u ekranning yarmi, lekin 34vw deyiladi: 3x zichlikda koʻzga farqi yoʻq, hajmi esa ikki baravar kam.
const CARD_SIZES = "(min-width: 1024px) 300px, 34vw";

// `eager` — birinchi ekrandagi rasmlar: kechiktirilsa (lazy), sahifa ochilganda boʻsh kataklar koʻrinib turardi.
// `sizes` — rasm ekranda egallaydigan en: brauzer shunga yarasha kichik nusxani oladi (next.config.ts, images).
export function ProductImage({ src, alt, className = "", eager = false, sizes = CARD_SIZES }: { src?: string | null; alt: string; className?: string; eager?: boolean; sizes?: string }) {
  if (!src) {
    return (
      <div className={`grid place-items-center bg-paper ${className}`} aria-hidden>
        <LogoMark className="h-1/4 max-h-16 min-h-5 w-1/4 min-w-5 max-w-16 opacity-25 grayscale" />
      </div>
    );
  }
  // width/height — faqat nisbat uchun; haqiqiy oʻlchamni className beradi.
  return (
    <Image src={src} alt={alt} width={640} height={800} sizes={sizes} unoptimized={!src.startsWith("/uploads/")} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} className={`bg-paper object-cover ${className}`} />
  );
}

export function Stars({ value, className = "", size = "h-3.5 w-3.5" }: { value: number; className?: string; size?: string }) {
  return (
    <span className={`inline-flex ${className}`} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 20 20" className={size}>
          <path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.7l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z" fill={n <= Math.round(value) ? "#222222" : "#d6d6d6"} />
        </svg>
      ))}
    </span>
  );
}

// Karta: foto birinchi oʻrinda, matn ixcham. Yurakcha ustiga olib borilganda chiqadi (telefonda doim).
// Nom ikki qatorgacha: oʻlcham ("17–21-razmer") uning oxirida turadi va bitta qatorda aynan u kesilib qolardi.
// Narx nomdan yuqorida — nom uzunligi har xil boʻlsa ham qatordagi narxlar bir chiziqda turadi.
export function ProductCard({ product, eager }: { product: Product; eager?: boolean }) {
  const age = ageLabel(product.recommended_age_min, product.recommended_age_max);
  const rating = product.rating;
  return (
    <div className="group relative">
      <Link href={`/p/${product.slug}`} className="block rounded-xl focus-visible:outline-offset-4">
        <div className="relative overflow-hidden rounded-xl bg-paper">
          <ProductImage src={product.images[0]?.url} alt={product.title} eager={eager} className={`aspect-square w-full transition duration-300 group-hover:scale-[1.03] ${product.in_stock ? "" : "opacity-60"}`} />
          {product.discount_percentage > 0 && product.in_stock && (
            <span className="absolute left-2 top-2 rounded-full bg-white px-2.5 py-1 text-xs font-bold shadow-[0_1px_4px_rgba(34,34,34,0.2)]">Chegirma</span>
          )}
          {!product.in_stock && <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink-soft">Hozircha yoʻq</span>}
          <LinkPending />
        </div>
        <p className="mt-2.5 flex flex-wrap items-baseline gap-x-1.5">
          <span className={`text-base font-bold ${product.original_price ? "text-price" : "text-ink"}`}>{formatSum(product.price)}</span>
          {product.original_price && (
            <>
              <span className="text-xs text-ink-soft line-through">{formatSum(product.original_price)}</span>
              {product.discount_percentage > 0 && <span className="text-xs font-semibold text-price">−{product.discount_percentage}%</span>}
            </>
          )}
        </p>
        <h3 className="mt-0.5 line-clamp-2 text-sm leading-snug group-hover:underline">{product.title}</h3>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[13px] text-ink-soft">
          {rating && rating.count > 0 && (
            <>
              <span className="font-semibold text-ink">{rating.average}</span>
              <Stars value={rating.average ?? 0} />
              <span>({rating.count})</span>
              {age && <span aria-hidden="true">·</span>}
            </>
          )}
          {age && <span>{age}</span>}
        </p>
        {rating && rating.count > 0 && <span className="sr-only">Reyting {rating.average}, {rating.count} ta sharh</span>}
      </Link>
      <FavoriteButton productId={product.id} title={product.title} />
    </div>
  );
}

// `row` — bosh sahifa javoni: telefonda yoniga suriladi, kompyuterda shuncha ustunli bitta qator. `wide` — 5 ustunli toʻr.
export function ProductGrid({ products, row, wide = false, eager = 0 }: { products: Product[]; row?: 4 | 5; wide?: boolean; eager?: number }) {
  return (
    <div
      className={
        row
          ? `no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 *:w-40 *:shrink-0 *:snap-start sm:mx-0 sm:grid sm:gap-4 sm:overflow-visible sm:px-0 sm:*:w-auto ${row === 4 ? "sm:grid-cols-4" : "sm:grid-cols-5"}`
          : `grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-9 ${wide ? "lg:grid-cols-5" : "lg:grid-cols-4"}`
      }
    >
      {products.map((product, i) => (
        <ProductCard key={product.id} product={product} eager={i < eager} />
      ))}
    </div>
  );
}
