import Link from "next/link";

// Birinchi, oxirgi va joriy sahifa atrofi; oradagi boʻshliq — null ("…").
// Hammasi chizilsa, 3000 mahsulotda 131 ta tugma chiqib, sahifani yoniga surib yuborardi.
export function pageWindow(page: number, pages: number): Array<number | null> {
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return shown.flatMap((n, i) => (i > 0 && n - shown[i - 1] > 1 ? [null, n] : [n]));
}

// Telefonda torroq: 375px da eng uzun holat ("← 1 … 59 60 61 … 131 →") bir qatorga sigʻishi kerak.
const cell = "grid h-11 min-w-9 place-items-center rounded-full px-1.5 font-semibold sm:min-w-11 sm:px-3";

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="flex flex-wrap items-center justify-center gap-0.5 sm:gap-2" aria-label="Sahifalar">
      {page > 1 && <Link href={href(page - 1)} rel="prev" aria-label="Oldingi sahifa" className={`${cell} hover:bg-paper`}>←</Link>}
      {pageWindow(page, pages).map((n, i) =>
        n === null ? (
          <span key={`gap-${i}`} aria-hidden="true" className="text-ink-soft sm:px-1">…</span>
        ) : (
          <Link key={n} href={href(n)} aria-current={n === page ? "page" : undefined} className={`${cell} ${n === page ? "bg-ink text-white" : "hover:bg-paper"}`}>
            {n}
          </Link>
        ),
      )}
      {page < pages && <Link href={href(page + 1)} rel="next" aria-label="Keyingi sahifa" className={`${cell} hover:bg-paper`}>→</Link>}
    </nav>
  );
}
