"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "./logo";

// Faqat mavjud sahifalarga havola: "Biz haqimizda" kabi sahifa yoʻq — paydo boʻlganda qoʻshiladi
// (boʻsh havola xaridorni aldaydi).
const COLUMNS = [
  { title: "Doʻkon", links: [["Barcha mahsulotlar", "/catalog"], ["Yangi kelganlar", "/catalog?sort=newest"], ["Ommabop", "/catalog?sort=popular"], ["Arzonroqdan", "/catalog?sort=price_asc"]] },
  { title: "Hisobim", links: [["Buyurtmalarim", "/orders"], ["Sevimlilar", "/favorites"], ["Savat", "/cart"], ["Profil", "/profile"]] },
];

export function SiteFooter({ phone }: { phone: string | null }) {
  // Admin panelning oʻz menyusi bor — doʻkon footeri u yerda kerak emas.
  if (usePathname().startsWith("/admin")) return null;
  return (
    <footer className="mt-auto bg-[#232347] text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div className="space-y-3">
          <Link href="/" className="flex items-center gap-2" aria-label="INBOLA bosh sahifa">
            <LogoMark className="h-9 w-9" />
            <span className="font-display text-2xl">inbola</span>
          </Link>
          <p className="max-w-xs text-sm text-white/75">Bola yoshiga mos oʻyinchoq, kitob va kiyimlar — bir joyda.</p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-3 text-base font-semibold">{column.title}</h2>
            <ul className="space-y-2 text-sm text-white/80">
              {column.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="hover:text-white hover:underline">{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h2 className="mb-3 text-base font-semibold">Yordam</h2>
          <ul className="space-y-2 text-sm text-white/80">
            <li><Link href="/delivery" className="hover:text-white hover:underline">Yetkazish va toʻlov</Link></li>
            <li><Link href="/privacy" className="hover:text-white hover:underline">Maxfiylik</Link></li>
            {phone && <li><Link href="/contacts" className="hover:text-white hover:underline">Aloqa</Link></li>}
          </ul>
          {phone && <p className="mt-4 text-sm text-white/80">Savollar: {phone}</p>}
        </div>
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-white/60 sm:px-6">© INBOLA, Toshkent</p>
      </div>
    </footer>
  );
}
