// Narx va toʻlov usullari serverdan: sozlama oʻzgarsa, sahifa ham oʻzi yangilanadi.
export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { formatSum, ORDER_STATUS_LABEL } from "@/lib/format";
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
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-3xl sm:text-4xl">Yetkazish va toʻlov</h1>
      <section className="space-y-2">
        <h2 className="text-xl font-bold">Yetkazish narxi</h2>
        <p>{shipping.flat_fee > 0 ? `Yetkazish — ${formatSum(shipping.flat_fee)}.` : "Yetkazish bepul."}</p>
        {shipping.flat_fee > 0 && shipping.free_from > 0 && <p>{formatSum(shipping.free_from)} dan boshlab yetkazish bepul.</p>}
        <p className="text-ink-soft">Yakuniy summa buyurtma berishdan oldin rasmiylashtirish sahifasida koʻrinadi.</p>
      </section>
      {methods.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xl font-bold">Toʻlov usullari</h2>
          <ul className="list-disc space-y-1 pl-5">{methods.map((m) => <li key={m}>{METHOD_TEXT[m] ?? m}</li>)}</ul>
        </section>
      )}
      <section className="space-y-2">
        <h2 className="text-xl font-bold">Buyurtma bosqichlari</h2>
        <p>{STEPS.map((status) => ORDER_STATUS_LABEL[status]).join(" → ")}</p>
        <p>Hozirgi holatni <Link href="/orders" className="font-semibold underline underline-offset-4">Buyurtmalarim</Link> sahifasida koʻrasiz.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-bold">Bekor qilish</h2>
        <p>Buyurtma hali tasdiqlanmagan va toʻlanmagan boʻlsa, uni buyurtma sahifasidagi «Bekor qilish» tugmasi bilan oʻzingiz bekor qilasiz.</p>
        {supportPhone && (
          <p>Tasdiqlangan yoki toʻlangan buyurtma boʻyicha, shuningdek mahsulot mos kelmasa yoki nuqsonli boʻlsa, buyurtma raqamini aytib <Link href="/contacts" className="font-semibold underline underline-offset-4">bizga qoʻngʻiroq qiling</Link>.</p>
        )}
      </section>
    </div>
  );
}
