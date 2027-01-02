"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/client-api";
import { formatSum, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { Address, CartResponse, Order, PaymentMethod } from "@/lib/types";
import { AddressForm, AddressLine } from "@/components/address-form";
import { ProductImage } from "@/components/product-card";
import { RequireUser } from "@/components/require-user";
import { useSession } from "@/components/session";
import { Button, ButtonLink, cardStyles, Empty, ErrorNote, Field, inputStyles, Spinner, tapArea } from "@/components/ui";

const METHOD_HINT: Record<string, string> = {
  PAYME: "Buyurtmadan keyin toʻlov sahifasi ochiladi",
  CLICK: "Buyurtmadan keyin toʻlov sahifasi ochiladi",
  CASH: "Pulni mahsulotni olganda berasiz",
};
const option = (selected: boolean) => `flex cursor-pointer gap-3 rounded-2xl border-2 p-4 transition ${selected ? "border-ink bg-paper" : "border-line bg-white hover:border-[#b8b8b8]"}`;

type Shipping = { flat_fee: number; free_from: number };
// Server bilan bir xil qoida (OrderService.shippingFee); yakuniy summani baribir server hisoblaydi.
const shippingFor = (amount: number, rules: Shipping) => (rules.free_from > 0 && amount >= rules.free_from ? 0 : rules.flat_fee);

function Checkout() {
  const router = useRouter();
  const { reloadCart } = useSession();
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [addressId, setAddressId] = useState<number | null>(null);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [notes, setNotes] = useState("");
  const [shipping, setShipping] = useState({ flat_fee: 0, free_from: 0 });
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api<CartResponse>("/cart"), api<Address[]>("/addresses"), api<PaymentMethod[]>("/payments/methods"), api<{ flat_fee: number; free_from: number }>("/shipping")])
      .then(([c, a, m, s]) => {
        setShipping(s);
        setCart(c);
        setAddresses(a);
        setAddressId(a.find((x) => x.is_main)?.id ?? a[0]?.id ?? null);
        setAdding(a.length === 0);
        setMethods(m);
        setMethod(m[0] ?? null);
      })
      .catch((e) => setError(errorText(e)));
  }, []);

  if (!cart) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
  if (!cart.items.length) {
    return (
      <Empty title="Savat boʻsh">
        <ButtonLink href="/catalog">Katalogga oʻtish</ButtonLink>
      </Empty>
    );
  }

  const shippingFee = shippingFor(cart.total_amount, shipping);
  const total = cart.total_amount + shippingFee;

  const blocked = cart.items.some((item) => item.problem);

  const placeOrder = async () => {
    if (!addressId || !method) return;
    setBusy(true);
    setError("");
    let order: Order;
    try {
      order = await api<Order>("/orders", {
        body: {
          items: cart.items.map((item) => ({ product_id: item.product.id, quantity: item.quantity })),
          address_id: addressId,
          payment_method: method,
          notes: notes || undefined,
          expected_total: total,
        },
      });
    } catch (e) {
      // Odatiy sabab — mahsulot shu orada tugagan yoki narxi oʻzgargan: savat va yetkazish qayta soʻraladi.
      // Tugma shundan keyin ochiladi — xaridor yangi summani koʻrmasdan qayta bosmasin.
      const fresh = await Promise.all([api<CartResponse>("/cart"), api<Shipping>("/shipping")]).catch(() => null);
      let change = "";
      if (fresh) {
        const next = fresh[0].total_amount + shippingFor(fresh[0].total_amount, fresh[1]);
        if (next !== total) change = `. Jami avval ${formatSum(total)} edi, endi ${formatSum(next)}`;
        setCart(fresh[0]);
        setShipping(fresh[1]);
      }
      setError(errorText(e) + change);
      setBusy(false);
      return;
    }
    // Shu yerdan boshlab buyurtma yaratilgan va savat serverda boʻshagan. Keyingi qadam
    // xato bersa ham bu sahifada qolinmaydi: tugma qayta bosilsa, ekrandagi eski savat
    // bilan ikkinchi buyurtma ochilib, zaxira ikki marta band boʻlardi.
    await reloadCart();
    if (method === "CASH") {
      router.replace(`/orders/${order.id}?new=1`);
      return;
    }
    try {
      const { payment_url } = await api<{ payment_url: string }>(`/payments/checkout/${order.id}`, { method: "POST" });
      // Toʻlov sahifasidan "Orqaga" bosilganda xaridor boʻsh savatga emas, buyurtmasiga qaytadi.
      window.history.replaceState(null, "", `/orders/${order.id}`);
      window.location.assign(payment_url);
    } catch {
      router.replace(`/orders/${order.id}?pay=failed`);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px] lg:gap-10">
      <div className="space-y-10">
        <section className="space-y-3">
          <h2 className="text-xl font-bold sm:text-2xl">Qayerga yetkazamiz</h2>
          {addresses.map((address) => (
            <label key={address.id} className={option(addressId === address.id)}>
              <input type="radio" name="address" checked={addressId === address.id} onChange={() => setAddressId(address.id)} className="mt-1 h-4 w-4 shrink-0 accent-ink" />
              <AddressLine address={address} />
            </label>
          ))}
          {adding ? (
            <AddressForm
              onSaved={(address) => {
                setAddresses((list) => [address, ...list]);
                setAddressId(address.id);
                setAdding(false);
              }}
              onCancel={addresses.length ? () => setAdding(false) : undefined}
            />
          ) : (
            <button className={`${tapArea} font-semibold text-ink underline underline-offset-4 hover:text-accent`} onClick={() => setAdding(true)}>Yangi manzil qoʻshish</button>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold sm:text-2xl">Toʻlov usuli</h2>
          {methods.map((m) => (
            <label key={m} className={option(method === m)}>
              <input type="radio" name="method" checked={method === m} onChange={() => setMethod(m)} className="mt-1 h-4 w-4 shrink-0 accent-ink" />
              <span>
                <span className="font-semibold">{PAYMENT_METHOD_LABEL[m] ?? m}</span>
                {METHOD_HINT[m] && <span className="block text-sm text-ink-soft">{METHOD_HINT[m]}</span>}
              </span>
            </label>
          ))}
          {!methods.length && <ErrorNote>Hozir toʻlov usullari mavjud emas. Birozdan keyin urinib koʻring.</ErrorNote>}
        </section>

        <Field label="Kuryer uchun izoh" hint="Majburiy emas: moʻljal, qulay vaqt">
          <textarea className={inputStyles} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} />
        </Field>
      </div>

      <aside className={`${cardStyles} h-fit space-y-4 p-5 shadow-[0_2px_12px_rgba(34,34,34,0.08)] lg:sticky lg:top-24`}>
        <h2 className="text-lg font-bold">Buyurtmangiz</h2>
        <ul className="max-h-80 space-y-3 overflow-y-auto text-sm">
          {cart.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3">
              <ProductImage src={item.product.product_image[0]?.url} alt="" sizes="56px" className="h-14 w-14 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1 leading-snug">
                {item.product.title} × {item.quantity}
                {item.problem && <span className="block font-semibold text-block-red">{item.problem}</span>}
              </span>
              <span className="shrink-0 font-semibold">{formatSum(Number(item.product.price) * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-2 border-t border-line pt-4">
          <div className="flex justify-between"><span>Mahsulotlar</span><span>{formatSum(cart.total_amount)}</span></div>
          <div className="flex justify-between"><span>Yetkazish</span><span>{shippingFee ? formatSum(shippingFee) : "Bepul"}</span></div>
          <div className="flex justify-between text-lg"><span>Jami</span><span className="font-bold">{formatSum(total)}</span></div>
        </div>
        {shipping.free_from > 0 && shippingFee > 0 && (
          <p className="text-sm text-ink-soft">{formatSum(shipping.free_from)}dan boshlab yetkazish bepul.</p>
        )}
        <ErrorNote>{error}</ErrorNote>
        {blocked && <ButtonLink href="/cart" variant="secondary" className="w-full">Savatni toʻgʻrilash</ButtonLink>}
        <Button className="w-full" onClick={placeOrder} disabled={busy || blocked || !addressId || !method}>
          {busy ? "Yuborilmoqda" : method === "CASH" ? "Buyurtma berish" : "Toʻlovga oʻtish"}
        </Button>
      </aside>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl sm:text-4xl">Rasmiylashtirish</h1>
      <RequireUser>
        <Checkout />
      </RequireUser>
    </div>
  );
}
