"use client";

import { useLinkStatus } from "next/link";

// Mahsulot va katalog sahifalari serverda chiziladi: sekin internetda bosilgandan keyin bir necha soniya
// hech narsa oʻzgarmasdi va xaridor qayta-qayta bosardi. loading.tsx qoʻyilmaydi — u bilan javob oqim boʻlib
// ketadi: yoʻq mahsulot 404 oʻrniga, server xatosi 500 oʻrniga 200 qaytarardi.
export function LinkPending() {
  const { pending } = useLinkStatus();
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-0 grid place-items-center bg-white/50 transition-opacity delay-100 ${pending ? "opacity-100" : "opacity-0"}`}>
      {pending && <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-ink/20 border-t-ink" />}
    </span>
  );
}
