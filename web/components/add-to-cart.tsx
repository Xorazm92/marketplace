"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, errorText, getTokens } from "@/lib/client-api";
import { Icon } from "./icons";
import { useSession } from "./session";
import { Button, ErrorNote, QuantityStepper } from "./ui";

export function AddToCart({ productId, inStock, min, max, price }: { productId: number; inStock: boolean; min: number; max: number | null; price: string }) {
  const { reloadCart } = useSession();
  const router = useRouter();
  const least = Math.max(1, min);
  const [quantity, setQuantity] = useState(least);
  const [state, setState] = useState<"idle" | "saving" | "added">("idle");
  const [error, setError] = useState("");
  const [buttonVisible, setButtonVisible] = useState(true);
  const main = useRef<HTMLDivElement>(null);

  // Telefonda tavsif va sharhlarga tushilganda asosiy tugma ekrandan chiqib ketadi — oʻrniga pastki panel.
  useEffect(() => {
    if (!main.current) return;
    const observer = new IntersectionObserver(([entry]) => setButtonVisible(entry.isIntersecting));
    observer.observe(main.current);
    return () => observer.disconnect();
  }, []);

  if (!inStock) return null;

  const add = async () => {
    const signIn = () => router.push(`/login?next=${encodeURIComponent(location.pathname)}`);
    // Token boʻyicha: sahifa endi ochilganda sessiya hali yuklanmagan, kirgan xaridor ham "mehmon" koʻrinadi.
    if (!getTokens("user")) return signIn();
    setState("saving");
    setError("");
    try {
      await api("/cart/add", { body: { product_id: productId, quantity } });
      await reloadCart();
      setState("added");
    } catch (e) {
      setState("idle");
      if (e instanceof ApiError && e.status === 401) return signIn();
      setError(errorText(e));
    }
  };
  const label = state === "saving" ? "Qoʻshilmoqda" : "Savatga qoʻshish";

  return (
    <div className="space-y-3">
      <div ref={main} className="flex items-center gap-3">
        <QuantityStepper value={quantity} onChange={setQuantity} min={least} max={max} />
        <Button onClick={add} disabled={state === "saving"} className="flex-1">{label}</Button>
      </div>
      {state === "added" && (
        <p role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper px-4 py-3 text-sm font-semibold">
          <span className="inline-flex items-center gap-2 text-price"><Icon name="check" className="h-5 w-5" />Savatga qoʻshildi</span>
          <Link href="/cart" className="underline underline-offset-4">Savatga oʻtish</Link>
        </p>
      )}
      <ErrorNote>{error}</ErrorNote>
      {!buttonVisible && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
          {/* Asosiy xato yozuvi bu paytda ekrandan tashqarida; ekran oʻquvchi uni allaqachon oʻqigan. */}
          {error && <p aria-hidden="true" className="w-full text-sm font-semibold text-block-red">{error}</p>}
          <span className="whitespace-nowrap text-lg font-bold">{price}</span>
          {state === "added"
            ? <Link href="/cart" className="inline-flex flex-1 items-center justify-center rounded-full bg-ink px-5 py-3 font-semibold text-white">Savatga oʻtish</Link>
            : <Button onClick={add} disabled={state === "saving"} className="flex-1 !px-4">{label}</Button>}
        </div>
      )}
    </div>
  );
}
