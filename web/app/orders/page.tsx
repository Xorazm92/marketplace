"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/client-api";
import { formatDate, formatSum } from "@/lib/format";
import type { Order, Page } from "@/lib/types";
import { Pager } from "@/components/admin/table";
import { AccountNav } from "@/components/account-nav";
import { StatusBadge } from "@/components/order-status";
import { ProductImage } from "@/components/product-card";
import { RequireUser } from "@/components/require-user";
import { ButtonLink, Empty, ErrorNote, Spinner } from "@/components/ui";

function Orders() {
  const [data, setData] = useState<Page<Order> | null>(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    api<Page<Order>>(`/orders?limit=20&page=${page}`).then(setData).catch((e) => setError(errorText(e)));
  }, [page]);

  if (!data) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
  if (!data.items.length) {
    return (
      <Empty title="Hali buyurtma yoʻq">
        <p className="mb-5">Birinchi buyurtmangiz va uning holati shu yerda koʻrinadi.</p>
        <ButtonLink href="/catalog">Katalogga oʻtish</ButtonLink>
      </Empty>
    );
  }
  return (
    <div className="space-y-4">
    <ErrorNote>{error}</ErrorNote>
    <ul className="space-y-3">
      {data.items.map((order) => (
        <li key={order.id}>
          <Link href={`/orders/${order.id}`} className="grid gap-4 rounded-2xl border border-line bg-white p-4 transition hover:border-ink sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-6 sm:p-5">
            <div>
              <p className="font-semibold">{order.order_number}</p>
              <p className="text-sm text-ink-soft">{formatDate(order.createdAt)}, {order.items.length} ta mahsulot</p>
            </div>
            <div className="flex gap-2">
              {order.items.slice(0, 4).map((item) => <ProductImage key={item.product_id} src={item.image} alt="" className="h-14 w-14 rounded-lg" />)}
              {order.items.length > 4 && <span className="grid h-14 w-14 place-items-center rounded-lg bg-paper text-sm font-semibold text-ink-soft">+{order.items.length - 4}</span>}
            </div>
            <div className="flex items-center justify-between gap-3 sm:min-w-56 sm:justify-end">
              <StatusBadge status={order.status} />
              <span className="whitespace-nowrap text-lg font-bold">{formatSum(order.final_amount)}</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
    <Pager page={data.page} pages={data.pages} onPage={setPage} />
    </div>
  );
}

export default function OrdersPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl sm:text-4xl">Buyurtmalarim</h1>
      <AccountNav />
      <RequireUser>
        <Orders />
      </RequireUser>
    </div>
  );
}
