import Link from "next/link";
import type { Showcase } from "@/lib/server-api";
import { CategoryIcon } from "./icons";
import { LinkPending } from "./link-pending";
import { ProductImage } from "./product-card";

const TONES = ["bg-[#fdebd2]", "bg-[#dcefe6]", "bg-[#e3e8f8]", "bg-[#f8e1e7]", "bg-[#f3ecd9]", "bg-[#e6f0f5]", "bg-[#efe6f6]", "bg-[#e9f1dc]"];

// Boʻlim muqovasi — shu boʻlimdagi birinchi fotoli mahsulot (alohida rasm yuklash shart emas).
// Foto boʻlmasa — boʻlim belgisi: bir xil harfli kartochkalar ("K", "K") boʻlimlarni ajratib bermasdi.
function Cover({ item, index, iconSize, sizes, className }: { item: Showcase[number]; index: number; iconSize: string; sizes: string; className: string }) {
  const image = item.products.find((product) => product.images[0])?.images[0].url;
  if (image) return <ProductImage src={image} alt="" sizes={sizes} className={`${className} transition duration-300 group-hover:scale-105`} />;
  return (
    <span className={`grid place-items-center text-ink/70 transition duration-300 group-hover:scale-105 ${TONES[index % TONES.length]} ${className}`}>
      <CategoryIcon slug={item.category.slug} className={iconSize} />
    </span>
  );
}

// "large" — bosh sahifa (kvadrat foto va mahsulot soni), "small" — katalog tepasidagi doiralar:
// mahsulotlar birinchi ekranda koʻrinishi uchun boʻlimlar bitta past qatorga sigʻadi.
export function CategoryTiles({ showcase, active, size = "large" }: { showcase: Showcase; active?: string; size?: "large" | "small" }) {
  const small = size === "small";
  return (
    <nav aria-label="Boʻlimlar" className="no-scrollbar -mx-4 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-1">
      <ul className={small ? "mx-auto flex w-fit gap-4 sm:gap-7" : "flex gap-3 sm:gap-4"}>
        {showcase.map((item, i) => {
          const selected = active === item.category.slug;
          return (
            <li key={item.category.id} className={small ? "w-20 shrink-0 sm:w-24" : "min-w-32 flex-1 sm:min-w-28"}>
              <Link href={`/catalog?category=${item.category.slug}`} aria-current={selected ? "page" : undefined} className="group block text-center">
                <span className={`relative mx-auto block overflow-hidden ${small ? "h-18 w-18 rounded-full sm:h-22 sm:w-22" : "rounded-2xl"} ${selected ? "ring-2 ring-ink ring-offset-2" : ""}`}>
                  <Cover item={item} index={i} iconSize={small ? "h-8 w-8" : "h-12 w-12"} sizes={small ? "80px" : "(min-width: 1024px) 300px, (min-width: 640px) 170px, 128px"} className={small ? "h-full w-full" : "aspect-square w-full"} />
                  <LinkPending />
                </span>
                <span className={`mt-2 block leading-snug group-hover:underline ${small ? "text-[13px]" : "text-sm"} ${selected ? "font-bold" : "font-semibold"}`}>{item.category.name}</span>
                {!small && (item.category.product_count ?? 0) >= 10 && <span className="mt-0.5 block text-[13px] text-ink-soft">{item.category.product_count} ta</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
