// Bitta chiziq uslubidagi ikonkalar (24×24, 1.6px). Yangi ikonka kerak boʻlsa — shu roʻyxatga.
const PATHS = {
  search: "M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20",
  heart: "M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z",
  cart: "M3 4h2.2l2.3 11.2A1.5 1.5 0 009 16.4h8.6a1.5 1.5 0 001.5-1.1L21 8H6.4M9.5 19.5v1M17.5 19.5v1",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20.5c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5",
  home: "M4 11l8-7 8 7v8.5a1 1 0 01-1 1h-4.5V14h-5v6.5H5a1 1 0 01-1-1z",
  grid: "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z",
  box: "M12 3l8.5 4.5v9L12 21l-8.5-4.5v-9zM3.5 7.5L12 12l8.5-4.5M12 12v9M7.7 5.3l8.6 4.5",
  truck: "M2.5 6h11.5v10.5H2.5zM14 9.5h4l3.5 3.5v3.5H14M7 19a1.9 1.9 0 100-3.8A1.9 1.9 0 007 19zM17.5 19a1.9 1.9 0 100-3.8 1.9 1.9 0 000 3.8z",
  wallet: "M4 7.5h15a1.5 1.5 0 011.5 1.5v9a1.5 1.5 0 01-1.5 1.5H5A1.5 1.5 0 013.5 18V6A1.5 1.5 0 015 4.5h12M16.5 13.5h.01",
  phone: "M7.5 2.5h9A1.5 1.5 0 0118 4v16a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 016 20V4a1.5 1.5 0 011.5-1.5zM11 18.5h2",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  left: "M14.5 5.5L8 12l6.5 6.5",
  right: "M9.5 5.5L16 12l-6.5 6.5",
  zoom: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5",
} as const;

// Boʻlim belgisi: boʻlimda hali fotoli mahsulot boʻlmaganda rasm oʻrnida turadi (kalit — boʻlim slug'i).
const CATEGORY_PATHS: Record<string, string> = {
  oyinchoqlar: "M8 4h8v8H8zM3.8 12H12v8H3.8zM12 12h8.2v8H12z",
  talimiy: "M2 9l10-5 10 5-10 5zM6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M22 9v5",
  konstruktorlar: "M3 10h18v9H3zM6 10V7h4v3M14 10V7h4v3",
  kitoblar: "M12 6.5C10 5 7 4.5 3.5 4.5v13C7 17.5 10 18 12 19.5c2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5zM12 6.5v13",
  kiyim: "M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 01-8 0z",
  "oyoq-kiyim": "M3 8v8.5A1.5 1.5 0 004.5 18H20a1 1 0 001-1c0-2.5-1.8-3.6-4-4.2L13 11 9.5 7.5 7 9.5zM3 15h18",
  chaqaloqlar: "M9.5 3h5v3h-5zM8 8.5A2.5 2.5 0 0110.5 6h3A2.5 2.5 0 0116 8.5V19a2 2 0 01-2 2h-4a2 2 0 01-2-2zM8 12h3M8 15.5h3",
  sport: "M12 3a9 9 0 100 18 9 9 0 000-18zM3.5 9.5c5 0 8 3 8 11.4M12.5 3c0 5 3 8 8.4 8.5",
  ijodkorlik: "M4 20l1-4.5L16.5 4a2 2 0 013 0l.5.5a2 2 0 010 3L8.5 19zM14 6.5l3.5 3.5",
};
const CATEGORY_DEFAULT = "M4 4h8l8 8-8 8-8-8zM8 8h.01";

function Svg({ d, className, filled }: { d: string; className: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={d} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Icon({ name, className = "h-6 w-6", filled }: { name: keyof typeof PATHS; className?: string; filled?: boolean }) {
  return <Svg d={PATHS[name]} className={className} filled={filled} />;
}

export function CategoryIcon({ slug, className = "h-10 w-10" }: { slug: string; className?: string }) {
  return <Svg d={CATEGORY_PATHS[slug] ?? CATEGORY_DEFAULT} className={className} />;
}
