"use client";

import Link from "next/link";
import { notFound, useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { api, errorText, isId, isMissing } from "@/lib/client-api";
import { formatDate, formatSum, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { Order } from "@/lib/types";
import { useConfirm } from "@/components/confirm-dialog";
import { Icon } from "@/components/icons";
import { OrderProgress, StatusBadge } from "@/components/order-status";
import { ProductImage } from "@/components/product-card";
import { RequireUser } from "@/components/require-user";
import { Button, cardStyles, ErrorNote, Spinner, tapArea, tapPadding } from "@/components/ui";

function OrderView() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const isNew = search.get("new") === "1";
  const payFailed = search.get("pay") === "failed";
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();

  // Toʻlov sahifasidan qaytganda holat URLʼdan emas, serverdan olinadi.
  const load = useCallback(() => api<Order>(`/orders/${id}`).then(setOrder).catch((e) => (isMissing(e) ? setMissing(true) : setError(errorText(e)))), [id]);
  useEffect(() => {
    load();
  }, [load]);

  // Provayder callbackʼi xaridor qaytganidan keyin kelishi mumkin: holat bir daqiqa
  // davomida qayta soʻraladi, aks holda toʻlangan buyurtma "toʻlanmagan" boʻlib koʻrinardi.
  const awaitingPayment = !!order && order.payment_method !== "CASH" && order.status === "PENDING" && order.payment_status !== "PAID";
  useEffect(() => {
    if (!awaitingPayment) return;
    let left = 12;
    const timer = setInterval(() => {
      if (--left < 0) clearInterval(timer);
      // Fondagi soʻrov: tarmoq bir zum uzilsa, buyurtma ustida xato chiqib qolmasin.
      else api<Order>(`/orders/${id}`).then(setOrder).catch(() => undefined);
    }, 5000);
    return () => clearInterval(timer);
  }, [awaitingPayment, id]);

  if (missing) notFound();
  if (!order) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
  const canPay = awaitingPayment;
  const canCancel = order.status === "PENDING" && order.payment_status !== "PAID";

  const pay = async () => {
    setBusy(true);
    setError("");
    try {
      const { payment_url } = await api<{ payment_url: string }>(`/payments/checkout/${order.id}`, { method: "POST" });
      window.location.assign(payment_url);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };
  const cancel = async () => {
    if (!(await confirm({ title: "Buyurtmani bekor qilasizmi?", text: "Uni tiklab boʻlmaydi, qaytadan buyurtma berish kerak boʻladi.", action: "Bekor qilish" }))) return;
    setBusy(true);
    setError("");
    try {
      setOrder(await api<Order>(`/orders/${order.id}/cancel`, { method: "POST" }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {isNew && order.payment_method === "CASH" && order.status === "PENDING" && (
        <p role="status" className="flex items-center gap-3 rounded-2xl bg-[#dcefe6] p-4 font-semibold"><Icon name="check" className="h-6 w-6 shrink-0 text-price" />Buyurtma qabul qilindi. Operator tez orada qoʻngʻiroq qiladi.</p>
      )}
      {payFailed && canPay && (
        <ErrorNote>Buyurtma yaratildi, lekin toʻlov sahifasi ochilmadi. «Toʻlash» tugmasi bilan qayta urinib koʻring.</ErrorNote>
      )}
      <div className="space-y-2">
        <div className="text-sm text-ink-soft"><Link href="/orders" className={`${tapPadding} inline-flex items-center gap-1 hover:underline`}><Icon name="left" className="h-4 w-4" />Hamma buyurtmalar</Link></div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-3xl sm:text-4xl">{order.order_number}</h1>
          <StatusBadge status={order.status} />
          <StatusBadge status={order.payment_status} kind="payment" />
        </div>
        <p className="text-ink-soft">{formatDate(order.createdAt)}</p>
      </div>
      {order.status !== "CANCELLED" && <div className={`${cardStyles} px-2 py-5 sm:p-6`}><OrderProgress status={order.status} /></div>}
      {order.status === "CANCELLED" && order.cancel_reason && <p className="text-ink-soft">Sabab: {order.cancel_reason}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:gap-10">
        <ul className="h-fit divide-y divide-line border-y border-line">
          {order.items.map((item) => (
            <li key={item.product_id} className="flex gap-4 py-4">
              <ProductImage src={item.image} alt="" sizes="96px" className="h-20 w-20 shrink-0 rounded-xl sm:h-24 sm:w-24" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {item.slug ? <Link href={`/p/${item.slug}`} className={`${tapArea} leading-snug hover:underline`}>{item.title}</Link> : <span className="leading-snug">{item.title}</span>}
                <span className="font-semibold">{item.quantity} × {formatSum(item.unit_price)}</span>
              </div>
            </li>
          ))}
        </ul>
        <aside className={`${cardStyles} h-fit space-y-3 p-5 text-sm shadow-[0_2px_12px_rgba(34,34,34,0.08)]`}>
          <div className="flex justify-between"><span>Mahsulotlar</span><span>{formatSum(order.total_amount)}</span></div>
          <div className="flex justify-between"><span>Yetkazish</span><span>{order.shipping_amount ? formatSum(order.shipping_amount) : "Bepul"}</span></div>
          <div className="flex justify-between border-b border-line pb-4 text-lg"><span>Jami</span><span className="font-bold">{formatSum(order.final_amount)}</span></div>
          <p>Toʻlov: <span className="font-semibold">{PAYMENT_METHOD_LABEL[order.payment_method]}</span></p>
          {order.shipping && (
            <p>
              Manzil: <span className="font-semibold">{[order.shipping.region, order.shipping.district, order.shipping.address].filter(Boolean).join(", ")}</span>
              <br />Telefon: {order.shipping.phone}
            </p>
          )}
          <ErrorNote>{error}</ErrorNote>
          {canPay && <p className="text-ink-soft">Toʻlagan boʻlsangiz, tasdiq bir necha daqiqada keladi — sahifa oʻzi yangilanadi.</p>}
          {canPay && <Button className="w-full" onClick={pay} disabled={busy}>Toʻlash</Button>}
          {canCancel && <Button variant="danger" className="w-full" onClick={cancel} disabled={busy}>Bekor qilish</Button>}
        </aside>
      </div>
    </div>
  );
}

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  if (!isId(id)) notFound();
  return (
    <RequireUser>
      <Suspense>
        <OrderView />
      </Suspense>
    </RequireUser>
  );
}
