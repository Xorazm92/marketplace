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
  const pathname = usePathname();
  // Admin panelning oʻz menyusi bor — doʻkon footeri u yerda kerak emas.
  if (pathname.startsWith("/admin")) return null;
  // Telefonda pastga yopishgan panel (menyu yoki "Savatga qoʻshish") footerning oxirini yopib qoʻymasin.
  const clearance = pathname.startsWith("/p/") ? "pb-20 lg:pb-0" : "pb-16 sm:pb-0";
  // Telefonda qatorlar orasi ham havolaga tegishli: barmoq uchun 40px.
  const link = "inline-block py-2.5 sm:py-1 hover:text-white hover:underline";
  return (
    <footer className={`mt-auto bg-[#232347] text-white ${clearance}`}>
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-12 sm:px-6 lg:grid-cols-4">
        <div className="col-span-2 space-y-3 lg:col-span-1">
          <Link href="/" className="inline-flex items-center gap-2" aria-label="INBOLA bosh sahifa">
            <LogoMark className="h-9 w-9" />
            <span className="font-display text-2xl">inbola</span>
          </Link>
          <p className="max-w-xs text-sm text-white/75">Bola yoshiga mos kiyim, poyabzal va oʻyinchoqlar — bir joyda.</p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-2 text-base font-semibold">{column.title}</h2>
            <ul className="text-sm text-white/80 sm:space-y-1">
              {column.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className={link}>{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h2 className="mb-2 text-base font-semibold">Yordam</h2>
          <ul className="text-sm text-white/80 sm:space-y-1">
            <li><Link href="/delivery" className={link}>Yetkazish va toʻlov</Link></li>
            <li><Link href="/privacy" className={link}>Maxfiylik</Link></li>
            {phone && <li><Link href="/contacts" className={link}>Aloqa</Link></li>}
          </ul>
          {phone && <p className="mt-4 text-sm text-white/80">Savollar: {phone}</p>}
        </div>
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-white/70 sm:px-6">© INBOLA, Toshkent</p>
      </div>
    </footer>
  );
}
