"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, errorText } from "@/lib/client-api";
import { formatSum } from "@/lib/format";
import type { CartResponse } from "@/lib/types";
import { Icon } from "@/components/icons";
import { ProductImage } from "@/components/product-card";
import { RequireUser } from "@/components/require-user";
import { useSession } from "@/components/session";
import { Button, ButtonLink, cardStyles, Empty, ErrorNote, QuantityStepper, Spinner, tapPadding } from "@/components/ui";

// Bepul yetkazishgacha qancha qolgani. Faqat koʻrsatkich — summani buyurtmada server hisoblaydi.
function FreeShipping({ total, from }: { total: number; from: number }) {
  const left = from - total;
  return (
    <div className="space-y-2 text-sm">
      <p>{left > 0 ? <>Yana <span className="font-semibold">{formatSum(left)}</span>lik xarid qilsangiz, yetkazish bepul.</> : <span className="font-semibold text-price">Yetkazish bepul</span>}</p>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-price transition-[width]" style={{ width: `${Math.min(100, (total / from) * 100)}%` }} /></div>
    </div>
  );
}

// Yangi son javobni kutmasdan koʻrinadi; summani baribir server qayta hisoblab qaytaradi.
function withQuantity(cart: CartResponse, itemId: number, quantity: number): CartResponse {
  const items = cart.items.map((item) => (item.id === itemId ? { ...item, quantity } : item)).filter((item) => item.quantity > 0);
  return { ...cart, items, total_amount: items.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0) };
}

function Cart() {
  const { reloadCart } = useSession();
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [shipping, setShipping] = useState({ flat_fee: 0, free_from: 0 });
  const [error, setError] = useState("");

  const [saving, setSaving] = useState(false);
  // Hali yuborilmagan sonlar: savat qatori → oxirgi tanlangan miqdor.
  const wanted = useRef(new Map<number, number>());
  const running = useRef(false);

  useEffect(() => {
    api<CartResponse>("/cart").then(setCart).catch((e) => setError(errorText(e)));
    api<{ flat_fee: number; free_from: number }>("/shipping").then(setShipping).catch(() => undefined);
  }, []);

  // Soʻrovlar navbat bilan ketadi, oraliq sonlar tashlab yuboriladi: "+" tez-tez bosilganda parallel
  // soʻrovlar bir-birini bosib, bosishlarning bir qismi yoʻqolib qolardi.
  const change = async (itemId: number, quantity: number) => {
    setCart((current) => current && withQuantity(current, itemId, quantity));
    wanted.current.set(itemId, quantity);
    if (running.current) return;
    running.current = true;
    setSaving(true);
    setError("");
    let failure = "";
    while (wanted.current.size) {
      for (const [id, value] of [...wanted.current]) {
        wanted.current.delete(id);
        try {
          if (value < 1) await api("/cart/remove", { method: "DELETE", body: { cart_item_id: id } });
          else await api("/cart/update", { method: "PUT", body: { cart_item_id: id, quantity: value } });
        } catch (e) {
          failure = errorText(e);
        }
      }
      if (wanted.current.size) continue;
      // Yakuniy holat serverdan: rad etilgan son ekranda qolib ketmaydi.
      try {
        const fresh = await api<CartResponse>("/cart");
        if (!wanted.current.size) setCart(fresh);
      } catch (e) {
        failure = errorText(e);
      }
    }
    running.current = false;
    setError(failure);
    setSaving(false);
    reloadCart();
  };

  if (!cart) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
  if (!cart.items.length) {
    return (
      <Empty title="Savat boʻsh">
        <p className="mb-5">Katalogdan bolangizga mos narsani tanlang.</p>
        <ButtonLink href="/catalog">Katalogga oʻtish</ButtonLink>
      </Empty>
    );
  }

  const blocked = cart.items.some((item) => item.problem);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:gap-10">
      <ul className="divide-y divide-line border-y border-line">
        {cart.items.map((item) => (
          <li key={item.id} className="flex gap-4 py-5">
            <ProductImage src={item.product.product_image[0]?.url} alt="" sizes="128px" className="h-24 w-24 shrink-0 rounded-xl sm:h-32 sm:w-32" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <Link href={`/p/${item.product.slug}`} className={`${tapPadding} min-w-0 flex-1 basis-40 leading-snug hover:underline`}>{item.product.title}</Link>
                <span className="text-lg font-bold">{formatSum(Number(item.product.price) * item.quantity)}</span>
              </div>
              {item.quantity > 1 && <p className="text-sm text-ink-soft">{formatSum(Number(item.product.price))} × {item.quantity}</p>}
              {item.problem && <p className="text-sm font-semibold text-block-red">{item.problem}</p>}
              <div className="mt-auto flex items-center gap-3 pt-2">
                {item.product.is_active && <QuantityStepper small value={item.quantity} onChange={(quantity) => change(item.id, quantity)} min={item.product.min_order_quantity} max={item.product.max_order_quantity} />}
                <button type="button" onClick={() => change(item.id, 0)} aria-label={`Oʻchirish: ${item.product.title}`} className="inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-ink-soft hover:bg-paper hover:text-block-red">
                  <Icon name="trash" className="h-5 w-5" /><span className="hidden sm:inline">Oʻchirish</span>
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <aside className={`${cardStyles} h-fit space-y-4 p-5 shadow-[0_2px_12px_rgba(34,34,34,0.08)] lg:sticky lg:top-24`}>
        <div className="flex items-baseline justify-between text-lg">
          <span>Jami</span>
          <span className="text-xl font-bold">{formatSum(cart.total_amount)}</span>
        </div>
        {shipping.flat_fee > 0 && shipping.free_from > 0
          ? <FreeShipping total={cart.total_amount} from={shipping.free_from} />
          : <p className="text-sm text-ink-soft">Yetkazish narxi keyingi qadamda hisoblanadi.</p>}
        <ErrorNote>{error}</ErrorNote>
        {blocked && <p className="text-sm font-semibold text-block-red">Qizil bilan belgilangan mahsulotlarni oʻchiring yoki miqdorini oʻzgartiring.</p>}
        {blocked || saving
          ? <Button className="w-full" disabled>Rasmiylashtirish</Button>
          : <ButtonLink href="/checkout" className="w-full">Rasmiylashtirish</ButtonLink>}
        <Link href="/catalog" className={`${tapPadding} block text-center text-sm font-semibold underline-offset-4 hover:underline`}>Xaridni davom ettirish</Link>
      </aside>
    </div>
  );
}

export default function CartPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl sm:text-4xl">Savat</h1>
      <RequireUser>
        <Cart />
      </RequireUser>
    </div>
  );
}
