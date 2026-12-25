import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AGE_GROUPS } from "@/components/age-picker";
import { CategoryTiles } from "@/components/category-tiles";
import { Icon } from "@/components/icons";
import { Pagination } from "@/components/pagination";
import { ProductGrid } from "@/components/product-card";
import { SortSelect } from "@/components/sort-select";
import { ButtonLink, Empty } from "@/components/ui";
import { formatSum } from "@/lib/format";
import { serverApi } from "@/lib/server-api";

const SORTS = [
  { value: "newest", label: "Yangilari" },
  { value: "price_asc", label: "Arzonroq" },
  { value: "price_desc", label: "Qimmatroq" },
  { value: "popular", label: "Ommabop" },
];
// Manzil qatorini xaridor qoʻlda oʻzgartirishi yoki eski havola kelishi mumkin. Yaroqsiz qiymat tashlab
// yuboriladi: aks holda API 400 qaytarib, katalog oʻrniga "Sahifa yuklanmadi" chiqardi.
const ALLOWED: Record<string, RegExp> = {
  q: /./,
  category: /^[a-z0-9-]+$/,
  sort: /^(newest|price_asc|price_desc|popular)$/,
  min_price: /^\d{1,9}$/,
  max_price: /^\d{1,9}$/,
  age_months: /^\d{1,3}$/,
  page: /^[1-9]\d{0,5}$/,
};
const pill = "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition";

type Raw = Record<string, string | string[] | undefined>;
function cleanParams(raw: Raw): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, valid] of Object.entries(ALLOWED)) {
    const value = raw[key];
    if (typeof value === "string" && valid.test(value)) params.set(key, value.slice(0, 100));
  }
  return params;
}

export async function generateMetadata(props: PageProps<"/catalog">): Promise<Metadata> {
  const params = cleanParams(await props.searchParams);
  const q = params.get("q");
  if (q) return { title: `“${q}” boʻyicha qidiruv` };
  const category = (await serverApi.categories()).find((c) => c.slug === params.get("category"));
  return { title: category?.name ?? "Katalog", description: category?.description ?? undefined };
}

export default async function CatalogPage(props: PageProps<"/catalog">) {
  const params = cleanParams(await props.searchParams);
  const active = (key: string) => params.get(key) ?? "";
  const query = new URLSearchParams(params);
  query.set("limit", "24");
  const [result, categories, showcase] = await Promise.all([serverApi.products(query.toString()), serverApi.categories(), serverApi.showcase()]);

  const href = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    return qs ? `/catalog?${qs}` : "/catalog";
  };
  // Mahsulotlar kamaygach eski havoladagi sahifa boʻsh qoladi: "topilmadi" deyish notoʻgʻri — ular bor, faqat oldinroqda.
  if (!result.items.length && result.total > 0) redirect(href({ page: result.pages > 1 ? String(result.pages) : null }));
  const category = categories.find((c) => c.slug === active("category"));
  const age = AGE_GROUPS.find((group) => String(group.months) === active("age_months"));
  const title = active("q") ? `“${active("q")}” boʻyicha` : (category?.name ?? "Barcha mahsulotlar");
  const subtitle = active("q") ? "Qidiruv natijalari" : (category?.description ?? "Bola yoshiga mos kiyim, poyabzal va oʻyinchoqlar");

  const price = [active("min_price") && `${formatSum(Number(active("min_price")))}dan`, active("max_price") && `${formatSum(Number(active("max_price")))}gacha`].filter(Boolean).join(" ");
  // Yoqilgan filtrlar: har birini alohida olib tashlash mumkin (hammasini tozalab, qaytadan tanlash shart emas).
  const chips = [
    active("q") && { label: `“${active("q")}”`, href: href({ q: null }) },
    active("category") && { label: category?.name ?? active("category"), href: href({ category: null }) },
    active("age_months") && { label: age ? `${age.label} yosh` : `${active("age_months")} oy`, href: href({ age_months: null }) },
    price && { label: price, href: href({ min_price: null, max_price: null }) },
  ].filter((chip): chip is { label: string; href: string } => Boolean(chip));
  const popular = result.items.length ? [] : (await serverApi.products("limit=8&sort=popular")).items;

  return (
    <div className="space-y-6">
      <header className="space-y-1 text-center">
        <h1 className="text-3xl [overflow-wrap:anywhere] sm:text-4xl">{title}</h1>
        <p className="text-sm text-ink-soft">{subtitle}</p>
      </header>

      {!active("q") && <CategoryTiles showcase={showcase} active={active("category")} size="small" />}

      <div className="flex flex-col gap-3 border-t border-line pt-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Yosh boʻyicha">
          {AGE_GROUPS.map((group) => {
            const selected = group === age;
            return (
              <Link key={group.label} href={href({ age_months: selected ? null : String(group.months) })} aria-current={selected ? "true" : undefined} className={`${pill} ${selected ? "border-ink bg-ink text-white" : "border-[#b8b8b8] bg-white hover:border-ink"}`}>
                {group.label} yosh
              </Link>
            );
          })}
        </div>

        <Form action="/catalog" className="flex flex-wrap items-center gap-2">
          {["q", "category", "age_months"].map((key) => active(key) && <input key={key} type="hidden" name={key} value={active(key)} />)}
          {/* key: filtr olib tashlanganda maydon eski qiymat bilan qolmasin (sahifa qayta yuklanmaydi). */}
          <div key={`${active("min_price")}-${active("max_price")}`} className={`${pill} gap-2 border-[#b8b8b8] bg-white pr-1 focus-within:border-ink`}>
            <span>Narx</span>
            <input name="min_price" type="number" inputMode="numeric" min={0} placeholder="dan" aria-label="Narxdan" defaultValue={active("min_price")} className="no-spinner w-16 bg-transparent font-normal outline-none" />
            <span aria-hidden="true">–</span>
            <input name="max_price" type="number" inputMode="numeric" min={0} placeholder="gacha" aria-label="Narxgacha" defaultValue={active("max_price")} className="no-spinner w-16 bg-transparent font-normal outline-none" />
            <button className="h-8 rounded-full bg-ink px-3 text-[13px] text-white hover:bg-black">Qoʻllash</button>
          </div>
          <label className={`${pill} gap-1 border-[#b8b8b8] bg-white focus-within:border-ink`}>
            <span className="font-normal text-ink-soft">Tartib:</span>
            <SortSelect key={active("sort")} options={SORTS} value={active("sort") || "newest"} />
          </label>
        </Form>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-2 text-sm text-ink-soft">{result.total} ta mahsulot</p>
        {chips.map((chip) => (
          <Link key={chip.label} href={chip.href} aria-label={`Filtrni olib tashlash: ${chip.label}`} className="inline-flex max-w-full items-center gap-1 rounded-full bg-paper py-1.5 pl-3 pr-2 text-sm font-semibold hover:bg-line">
            <span className="truncate">{chip.label}</span>
            <Icon name="close" className="h-4 w-4 shrink-0" />
          </Link>
        ))}
        {chips.length > 1 && <Link href="/catalog" className="px-2 py-1.5 text-sm font-semibold underline underline-offset-4">Filtrlarni tozalash</Link>}
      </div>

      {result.items.length ? (
        <ProductGrid products={result.items} eager={4} />
      ) : (
        <>
          <Empty title="Bu filtrlar boʻyicha hech narsa topilmadi">
            <p className="mb-5">Soʻzni qisqartirib yozing yoki filtrlardan birini olib tashlang.</p>
            <ButtonLink href="/catalog">Barcha mahsulotlar</ButtonLink>
          </Empty>
          {popular.length > 0 && (
            <section className="space-y-5 pt-6">
              <h2 className="text-xl font-bold sm:text-2xl">Ommabop mahsulotlar</h2>
              <ProductGrid products={popular} />
            </section>
          )}
        </>
      )}

      <div className="pt-4">
        <Pagination page={result.page} pages={result.pages} href={(page) => { const next = new URLSearchParams(params); next.set("page", String(page)); return `/catalog?${next}`; }} />
      </div>
    </div>
  );
}
