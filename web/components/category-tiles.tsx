import Link from "next/link";
import type { Category, Product } from "@/lib/types";

const TONES = ["bg-[#fdebd2]", "bg-[#dcefe6]", "bg-[#e3e8f8]", "bg-[#f8e1e7]", "bg-[#f3ecd9]", "bg-[#e6f0f5]", "bg-[#efe6f6]", "bg-[#e9f1dc]"];
import { ProductImage } from "./product-card";

// Boʻlim kartochkalari: rasm — shu boʻlimdagi birinchi mahsulot fotosi (alohida rasm yuklash shart emas).
export function CategoryTiles({ categories, products, active }: { categories: Category[]; products: Product[]; active?: string }) {
  const cover = new Map<number, string>();
  for (const product of products) {
    const url = product.images[0]?.url;
    if (product.category && url && !cover.has(product.category.id)) cover.set(product.category.id, url);
  }
  return (
    <nav aria-label="Boʻlimlar" className="no-scrollbar flex gap-4 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible lg:grid-cols-8">
      {categories.map((category, i) => {
        const selected = active === category.slug;
        const image = cover.get(category.id);
        return (
          <Link key={category.id} href={`/catalog?category=${category.slug}`} aria-current={selected ? "page" : undefined} className="group w-28 shrink-0 sm:w-auto">
            <span className={`block overflow-hidden rounded-xl ${selected ? "ring-2 ring-ink ring-offset-2" : ""}`}>
              {image ? (
                <ProductImage src={image} alt="" className="aspect-[4/5] w-full transition duration-300 group-hover:scale-105" />
              ) : (
                // Boʻlimda hali fotoli mahsulot yoʻq: boʻsh joy oʻrniga rangli fon va bosh harf.
                <span aria-hidden="true" className={`grid aspect-[4/5] w-full place-items-center font-display text-5xl text-ink/70 transition duration-300 group-hover:scale-105 ${TONES[i % TONES.length]}`}>
                  {category.name.charAt(0)}
                </span>
              )}
            </span>
            <span className={`mt-2 block text-center text-sm ${selected ? "font-bold" : "font-semibold"} group-hover:underline`}>{category.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}
