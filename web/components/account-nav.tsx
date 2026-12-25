"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/orders", label: "Buyurtmalarim" },
  { href: "/favorites", label: "Sevimlilar" },
  { href: "/profile", label: "Profil" },
];

// Kabinet sahifalari orasida oʻtish: ilgari buyurtmalarga faqat footer yoki profil ostidagi havola olib borardi.
export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Kabinet" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className={`-mb-px shrink-0 border-b-2 px-3 py-3 text-sm font-semibold ${active ? "border-ink" : "border-transparent text-ink-soft hover:text-ink"}`}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
