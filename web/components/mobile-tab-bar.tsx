"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";
import { useSession } from "./session";
import { CountBadge } from "./site-header";

// Mahsulot va rasmiylashtirish sahifalarida pastki joy asosiy tugmaniki (add-to-cart.tsx), panel chiqmaydi.
const HIDDEN = ["/admin", "/p/", "/checkout"];

export function MobileTabBar() {
  const { user, ready, favorites } = useSession();
  const pathname = usePathname();
  if (HIDDEN.some((prefix) => pathname.startsWith(prefix))) return null;

  const guest = ready && !user;
  const tabs = [
    { href: "/", label: "Bosh sahifa", icon: "home", count: 0 },
    { href: "/catalog", label: "Katalog", icon: "grid", count: 0 },
    { href: "/favorites", label: "Sevimlilar", icon: "heart", count: favorites.size },
    { href: "/orders", label: "Buyurtmalar", icon: "box", count: 0 },
    { href: guest ? "/login" : "/profile", label: guest ? "Kirish" : "Kabinet", icon: "user", count: 0 },
  ] as const;

  return (
    <nav aria-label="Pastki menyu" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link href={tab.href} aria-current={active ? "page" : undefined} className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${active ? "font-bold text-ink" : "text-ink-soft"}`}>
                <span className="relative px-2">
                  <Icon name={tab.icon} className="h-6 w-6" />
                  <CountBadge count={tab.count} />
                </span>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
