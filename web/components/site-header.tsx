"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import type { Category } from "@/lib/types";
import { LogoMark } from "./logo";
import { useSession } from "./session";

const icon = "h-6 w-6";

function SearchForm({ className = "" }: { className?: string }) {
  // Qidiruv soʻzi katalogdan qaytganda ham maydonda turadi.
  const q = useSearchParams().get("q") ?? "";
  return (
    <form action="/catalog" role="search" className={`relative ${className}`}>
      <input
        key={q}
        name="q"
        type="search"
        defaultValue={q}
        placeholder="Oʻyinchoq, kitob, kiyim qidiring"
        aria-label="Qidirish"
        className="h-12 w-full rounded-full border-2 border-ink bg-white pl-5 pr-14 text-base outline-none placeholder:text-ink-soft focus:shadow-[0_0_0_4px_rgba(34,34,34,0.12)]"
      />
      <button type="submit" aria-label="Qidirish" className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-accent text-white transition hover:scale-105">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
          <path d="M15.5 15.5L20 20" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </button>
    </form>
  );
}

export function SiteHeader() {
  const { user, cartCount, favorites, ready } = useSession();
  const pathname = usePathname();
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    api<Category[]>("/category").then(setCategories).catch(() => undefined);
  }, []);

  if (pathname.startsWith("/admin")) return null;
  const favoriteCount = favorites.size;

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 pt-3 sm:gap-5 sm:px-6 sm:pt-3.5">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-ink" aria-label="INBOLA bosh sahifa">
          <LogoMark className="h-9 w-9" />
          <span className="hidden font-display text-[28px] leading-none tracking-tight min-[400px]:inline">inbola</span>
        </Link>
        <Suspense fallback={<div className="hidden h-12 flex-1 sm:block" />}>
          <SearchForm className="hidden flex-1 sm:block" />
        </Suspense>
        <nav className="ml-auto flex items-center gap-1 text-sm font-semibold sm:gap-2" aria-label="Hisob">
          {ready &&
            (user ? (
              <Link href="/profile" className="rounded-full px-3 py-2 hover:bg-paper">{user.first_name || "Profil"}</Link>
            ) : (
              <Link href="/login" className="rounded-full px-3 py-2 hover:bg-paper">Kirish</Link>
            ))}
          <Link href="/favorites" aria-label={favoriteCount ? `Sevimlilar (${favoriteCount})` : "Sevimlilar"} className="relative grid h-11 w-11 place-items-center rounded-full hover:bg-paper">
            <svg viewBox="0 0 24 24" className={icon} aria-hidden="true">
              <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            {favoriteCount > 0 && <span className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-ink px-1 text-center text-[11px] leading-5 text-white">{favoriteCount}</span>}
          </Link>
          <Link href="/cart" aria-label={cartCount ? `Savat (${cartCount} ta mahsulot)` : "Savat"} className="relative grid h-11 w-11 place-items-center rounded-full hover:bg-paper">
            <svg viewBox="0 0 24 24" className={icon} aria-hidden="true">
              <path d="M3 4h2.2l2.3 11.2a1.5 1.5 0 001.5 1.2h8.6a1.5 1.5 0 001.5-1.1L21 8H6.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="9.5" cy="20" r="1.4" fill="currentColor" />
              <circle cx="17.5" cy="20" r="1.4" fill="currentColor" />
            </svg>
            {cartCount > 0 && <span className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-ink px-1 text-center text-[11px] leading-5 text-white">{cartCount}</span>}
          </Link>
        </nav>
      </div>
      <div className="px-4 pt-3 sm:hidden">
        <Suspense fallback={<div className="h-12" />}>
          <SearchForm />
        </Suspense>
      </div>
      <nav aria-label="Asosiy menyu" className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 py-2 text-sm font-semibold sm:justify-center sm:px-6">
        <Link href="/catalog" className="shrink-0 rounded-full px-3 py-2 hover:bg-paper">Katalog</Link>
        {categories.map((category) => (
          <Link key={category.id} href={`/catalog?category=${category.slug}`} className="shrink-0 whitespace-nowrap rounded-full px-3 py-2 hover:bg-paper">
            {category.name}
          </Link>
        ))}
      </nav>
    </header>
  );
}
