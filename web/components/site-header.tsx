"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { hasProducts, type Category } from "@/lib/types";
import { Icon } from "./icons";
import { LogoMark } from "./logo";
import { useSession } from "./session";

function SearchForm() {
  // Qidiruv soʻzi katalogdan qaytganda ham maydonda turadi.
  const q = useSearchParams().get("q") ?? "";
  return (
    <Form action="/catalog" role="search" className="relative flex-1">
      <input
        key={q}
        name="q"
        type="search"
        defaultValue={q}
        placeholder="Mahsulot qidiring"
        aria-label="Qidirish"
        className="h-11 w-full rounded-full border-2 border-ink bg-white pl-4 pr-12 text-base outline-none placeholder:text-ink-soft focus:shadow-[0_0_0_4px_rgba(34,34,34,0.12)] sm:h-12 sm:pl-5 sm:pr-14"
      />
      <button type="submit" aria-label="Qidirish" className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-accent text-white transition hover:scale-105 sm:right-1.5">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
          <path d="M15.5 15.5L20 20" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </button>
    </Form>
  );
}

const navLink = "shrink-0 whitespace-nowrap rounded-full px-3 py-2 hover:bg-paper";

function CategoryLinks({ categories }: { categories: Category[] }) {
  const active = useSearchParams().get("category");
  const onCatalog = usePathname() === "/catalog";
  const state = (selected: boolean) => ({ "aria-current": selected ? ("page" as const) : undefined, className: `${navLink} ${selected ? "bg-paper underline decoration-2 underline-offset-8" : ""}` });
  return (
    <>
      <Link href="/catalog" {...state(onCatalog && !active)}>Katalog</Link>
      {categories.map((category) => (
        <Link key={category.id} href={`/catalog?category=${category.slug}`} {...state(onCatalog && active === category.slug)}>
          {category.name}
        </Link>
      ))}
    </>
  );
}

export function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return <span className="absolute right-0 top-0 min-w-5 rounded-full bg-ink px-1 text-center text-[11px] font-semibold leading-5 text-white">{count > 99 ? "99+" : count}</span>;
}

// Telefonda tepada faqat belgi, qidiruv va savat qoladi (bitta qator) — qolgan boʻlimlar pastdagi panelda
// (mobile-tab-bar.tsx). Ilgari uch qatorli yopishqoq header telefon ekranining beshdan birini egallardi.
export function SiteHeader() {
  const { user, cartCount, favorites, ready } = useSession();
  const pathname = usePathname();
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    api<Category[]>("/category").then((list) => setCategories(list.filter(hasProducts))).catch(() => undefined);
  }, []);

  if (pathname.startsWith("/admin")) return null;
  const favoriteCount = favorites.size;
  const iconLink = "relative h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-paper";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-white sm:border-b-0">
        <div className="mx-auto flex max-w-7xl items-center gap-2.5 px-4 py-2.5 sm:gap-5 sm:px-6 sm:pb-2 sm:pt-3.5">
          <Link href="/" className="flex shrink-0 items-center gap-2 text-ink" aria-label="INBOLA bosh sahifa">
            <LogoMark className="h-9 w-9" />
            <span className="hidden font-display text-[28px] leading-none tracking-tight sm:inline">inbola</span>
          </Link>
          <Suspense fallback={<div className="h-11 flex-1 rounded-full border-2 border-ink sm:h-12" />}>
            <SearchForm />
          </Suspense>
          <nav className="flex items-center text-sm font-semibold sm:gap-1" aria-label="Hisob">
            {ready &&
              (user ? (
                <Link href="/profile" className="hidden max-w-40 items-center gap-1.5 rounded-full px-3 py-2 hover:bg-paper sm:flex">
                  <Icon name="user" className="h-5 w-5 shrink-0" />
                  <span className="truncate">{user.first_name || "Profil"}</span>
                </Link>
              ) : (
                <Link href="/login" className="hidden rounded-full px-3 py-2 hover:bg-paper sm:block">Kirish</Link>
              ))}
            <Link href="/favorites" aria-label={favoriteCount ? `Sevimlilar (${favoriteCount})` : "Sevimlilar"} className={`${iconLink} hidden sm:grid`}>
              <Icon name="heart" />
              <CountBadge count={favoriteCount} />
            </Link>
            <Link href="/cart" aria-label={cartCount ? `Savat (${cartCount} ta mahsulot)` : "Savat"} className={`${iconLink} -mr-2 grid sm:mr-0`}>
              <Icon name="cart" />
              <CountBadge count={cartCount} />
            </Link>
          </nav>
        </div>
      </header>
      {/* Boʻlimlar qatori yopishqoq emas: aylantirilganda mahsulotlarga joy boʻshaydi. */}
      <nav aria-label="Asosiy menyu" className="border-b border-line bg-white">
        <div className="no-scrollbar mx-auto flex min-h-[52px] max-w-7xl items-center gap-1 overflow-x-auto px-3 py-1.5 text-sm font-semibold sm:px-6 lg:[justify-content:safe_center]">
          <Suspense fallback={<Link href="/catalog" className={navLink}>Katalog</Link>}>
            <CategoryLinks categories={categories} />
          </Suspense>
        </div>
      </nav>
    </>
  );
}
