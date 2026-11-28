"use client";

import { usePathname, useRouter } from "next/navigation";
import { useSession } from "./session";

// Yurakcha: kartaning burchagida (variant "card") yoki mahsulot sahifasida (variant "full").
// Holat sessiyada — bitta mahsulot hamma joyda bir xil koʻrinadi.
export function FavoriteButton({ productId, title, variant = "card" }: { productId: number; title: string; variant?: "card" | "full" }) {
  const { favorites, toggleFavorite } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const active = favorites.has(productId);
  const label = active ? `Sevimlilardan olib tashlash: ${title}` : `Sevimlilarga qoʻshish: ${title}`;

  const toggle = async (event: React.MouseEvent) => {
    // Karta butunligicha havola — yurakcha bosilganda mahsulot sahifasiga oʻtib ketmasin.
    event.preventDefault();
    event.stopPropagation();
    if (!(await toggleFavorite(productId))) router.push(`/login?next=${encodeURIComponent(pathname)}`);
  };

  const heart = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"
        fill={active ? "#c4321d" : "none"}
        stroke={active ? "#c4321d" : "currentColor"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (variant === "full") {
    return (
      <button type="button" onClick={toggle} aria-pressed={active} aria-label={label} className="inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-white px-6 py-3 font-semibold transition hover:scale-[1.02] hover:bg-paper">
        {heart}
        {active ? "Sevimlilarda" : "Sevimlilarga qoʻshish"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={active}
      aria-label={label}
      className={`absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-white text-ink shadow-[0_1px_4px_rgba(34,34,34,0.25)] transition hover:scale-110 ${active ? "opacity-100" : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"}`}
    >
      {heart}
    </button>
  );
}
