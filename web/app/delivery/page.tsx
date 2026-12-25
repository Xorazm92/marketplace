// Narx va toʻlov usullari serverdan: sozlama oʻzgarsa, sahifa ham oʻzi yangilanadi.
export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { formatSum, ORDER_STATUS_LABEL } from "@/lib/format";
import { Icon } from "@/components/icons";
import { cardStyles } from "@/components/ui";
import { serverApi } from "@/lib/server-api";
import { supportPhone } from "@/lib/site";

export const metadata: Metadata = { title: "Yetkazish va toʻlov", description: "Yetkazish narxi, toʻlov usullari, buyurtma bosqichlari va bekor qilish." };

const METHOD_TEXT: Record<string, string> = {
  PAYME: "Payme — buyurtmadan keyin Payme sahifasida toʻlaysiz.",
  CLICK: "Click — buyurtmadan keyin Click sahifasida toʻlaysiz.",
  CASH: "Naqd — pulni mahsulotni olganda berasiz.",
};
const STEPS = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

export default async function DeliveryPage() {
  const [shipping, methods] = await Promise.all([serverApi.shipping(), serverApi.paymentMethods()]);
  const card = `${cardStyles} space-y-2 p-5 sm:p-6`;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-3xl sm:text-4xl">Yetkazish va toʻlov</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <section className={card}>
          <Icon name="truck" className="h-8 w-8" />
          <h2 className="text-xl font-bold">Yetkazish narxi</h2>
          <p>{shipping.flat_fee > 0 ? `Yetkazish — ${formatSum(shipping.flat_fee)}.` : "Yetkazish bepul."}</p>
          {shipping.flat_fee > 0 && shipping.free_from > 0 && <p>{formatSum(shipping.free_from)}dan boshlab yetkazish bepul.</p>}
          <p className="text-sm text-ink-soft">Yakuniy summa buyurtma berishdan oldin rasmiylashtirish sahifasida koʻrinadi.</p>
        </section>
        {methods.length > 0 && (
          <section className={card}>
            <Icon name="wallet" className="h-8 w-8" />
            <h2 className="text-xl font-bold">Toʻlov usullari</h2>
            <ul className="space-y-1.5">{methods.map((m) => <li key={m}>{METHOD_TEXT[m] ?? m}</li>)}</ul>
          </section>
        )}
      </div>
      <section className={card}>
        <h2 className="text-xl font-bold">Buyurtma bosqichlari</h2>
        <ol className="grid gap-3 py-2 sm:grid-cols-5">
          {STEPS.map((status, i) => (
            <li key={status} className="flex items-center gap-3 font-semibold sm:flex-col sm:text-center sm:text-sm">
              <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper font-display text-lg">{i + 1}</span>
              {ORDER_STATUS_LABEL[status]}
            </li>
          ))}
        </ol>
        <p>Hozirgi holatni <Link href="/orders" className="font-semibold underline underline-offset-4">Buyurtmalarim</Link> sahifasida koʻrasiz.</p>
      </section>
      <section className={card}>
        <h2 className="text-xl font-bold">Bekor qilish</h2>
        <p>Buyurtma hali tasdiqlanmagan va toʻlanmagan boʻlsa, uni buyurtma sahifasidagi «Bekor qilish» tugmasi bilan oʻzingiz bekor qilasiz.</p>
        {supportPhone && (
          <p>Tasdiqlangan yoki toʻlangan buyurtma boʻyicha, shuningdek mahsulot mos kelmasa yoki nuqsonli boʻlsa, buyurtma raqamini aytib <Link href="/contacts" className="font-semibold underline underline-offset-4">bizga qoʻngʻiroq qiling</Link>.</p>
        )}
      </section>
    </div>
  );
}
