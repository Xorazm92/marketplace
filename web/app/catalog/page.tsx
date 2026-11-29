import type { Metadata } from "next";
import Link from "next/link";
import { AGE_GROUPS } from "@/components/age-picker";
import { CategoryTiles } from "@/components/category-tiles";
import { ProductGrid } from "@/components/product-card";
import { Empty } from "@/components/ui";
import { serverApi } from "@/lib/server-api";

export const metadata: Metadata = { title: "Katalog" };

const SORTS = [
  { value: "newest", label: "Yangilari" },
  { value: "price_asc", label: "Arzonroq" },
  { value: "price_desc", label: "Qimmatroq" },
  { value: "popular", label: "Ommabop" },
];
const ALLOWED = ["q", "category", "sort", "min_price", "max_price", "age_months", "page"];
const pill = "inline-flex shrink-0 items-center rounded-full border px-4 py-2 text-sm font-semibold transition";

export default async function CatalogPage(props: PageProps<"/catalog">) {
  const raw = await props.searchParams;
  const params = new URLSearchParams();
  for (const key of ALLOWED) {
    const value = raw[key];
    if (typeof value === "string" && value) params.set(key, value);
  }
  params.set("limit", "24");

  // Boʻlim kartochkalari rasmi uchun — soʻnggi mahsulotlar (60 s kesh, bosh sahifa bilan umumiy).
  const [result, categories, recent] = await Promise.all([serverApi.products(params.toString()), serverApi.categories(), serverApi.products("limit=48&sort=newest")]);
  const active = (key: string) => params.get(key) ?? "";
  const withParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    next.delete("limit");
    next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    return qs ? `/catalog?${qs}` : "/catalog";
  };
  const pageHref = (page: number) => {
    const next = new URLSearchParams(params);
    next.delete("limit");
    next.set("page", String(page));
    return `/catalog?${next}`;
  };
  const category = categories.find((c) => c.slug === active("category"));
  const title = active("q") ? `“${active("q")}” boʻyicha` : (category?.name ?? "Barcha mahsulotlar");
  const subtitle = active("q") ? "Qidiruv natijalari" : (category?.description ?? "Bola yoshiga mos oʻyinchoq, kitob va kiyimlar");
  const filtered = ["q", "category", "age_months", "min_price", "max_price"].some((key) => active(key));

  return (
    <div className="space-y-8">
      <header className="space-y-1 pt-2 text-center">
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        <p className="text-sm text-ink-soft">{subtitle}</p>
      </header>

      {!active("q") && <CategoryTiles categories={categories} products={recent.items} active={active("category")} />}

      <div className="space-y-3">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1" role="group" aria-label="Yosh boʻyicha">
          {AGE_GROUPS.map((group) => {
            const selected = active("age_months") === String(group.months);
            return (
              <Link key={group.label} href={withParam("age_months", selected ? null : String(group.months))} aria-pressed={selected} className={`${pill} ${selected ? "border-ink bg-ink text-white" : "border-[#b8b8b8] bg-white hover:border-ink"}`}>
                {group.label} yosh
              </Link>
            );
          })}
          {filtered && (
            <Link href="/catalog" className={`${pill} border-transparent text-ink underline underline-offset-4`}>Filtrlarni tozalash</Link>
          )}
        </div>

        <form action="/catalog" className="flex flex-wrap items-center gap-2">
          {["q", "category", "age_months"].map((key) => active(key) && <input key={key} type="hidden" name={key} value={active(key)} />)}
          <label className={`${pill} gap-2 border-[#b8b8b8] bg-white font-normal`}>
            <span className="font-semibold">Narx</span>
            <input name="min_price" type="number" min={0} placeholder="dan" aria-label="Narxdan" defaultValue={active("min_price")} className="w-20 bg-transparent outline-none" />
            <span aria-hidden="true">–</span>
            <input name="max_price" type="number" min={0} placeholder="gacha" aria-label="Narxgacha" defaultValue={active("max_price")} className="w-20 bg-transparent outline-none" />
          </label>
          <label className={`${pill} gap-1 border-[#b8b8b8] bg-white`}>
            <span className="font-normal text-ink-soft">Tartib:</span>
            <select name="sort" defaultValue={active("sort") || "newest"} aria-label="Tartib" className="bg-transparent font-semibold outline-none">
              {SORTS.map((sort) => (
                <option key={sort.value} value={sort.value}>{sort.label}</option>
              ))}
            </select>
          </label>
          <button className={`${pill} border-ink bg-ink text-white hover:bg-black`}>Qoʻllash</button>
          <p className="ml-auto text-sm text-ink-soft">{result.total} ta mahsulot</p>
        </form>
      </div>

      {result.items.length ? (
        <ProductGrid products={result.items} />
      ) : (
        <Empty title="Bu filtrlar boʻyicha hech narsa topilmadi">
          <Link href="/catalog" className="font-semibold text-ink underline underline-offset-4">Filtrlarni tozalash</Link>
        </Empty>
      )}

      {result.pages > 1 && (
        <nav className="flex justify-center gap-2" aria-label="Sahifalar">
          {Array.from({ length: result.pages }, (_, i) => i + 1).map((page) => (
            <Link
              key={page}
              href={pageHref(page)}
              aria-current={page === result.page ? "page" : undefined}
              className={`grid h-11 min-w-11 place-items-center rounded-full px-3 font-semibold ${page === result.page ? "bg-ink text-white" : "hover:bg-paper"}`}
            >
              {page}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
