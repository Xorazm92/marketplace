"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, errorText, pageNumber } from "@/lib/client-api";
import { formatDate, formatSum } from "@/lib/format";
import type { Order, Page } from "@/lib/types";
import { AccountNav } from "@/components/account-nav";
import { StatusBadge } from "@/components/order-status";
import { Pagination } from "@/components/pagination";
import { ProductImage } from "@/components/product-card";
import { RequireUser } from "@/components/require-user";
import { ButtonLink, Empty, ErrorNote, Spinner } from "@/components/ui";

// Sahifa raqami manzilda: buyurtmadan "Orqaga" qaytilganda oʻsha sahifa ochiladi (katalogdagi kabi).
const pageHref = (page: number) => (page > 1 ? `/orders?page=${page}` : "/orders");

function Orders() {
  const router = useRouter();
  const page = pageNumber(useSearchParams().get("page"));
  const [data, setData] = useState<Page<Order> | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let stale = false;
    api<Page<Order>>(`/orders?limit=20&page=${page}`)
      .then((result) => {
        if (stale) return;
        // Oxirgidan keyingi sahifa boʻsh: "Hali buyurtma yoʻq" deyish yolgʻon boʻlardi.
        if (!result.items.length && page > 1) return router.replace(pageHref(result.pages));
        setData(result);
        setError("");
      })
      .catch((e) => !stale && setError(errorText(e)));
    return () => {
      stale = true;
    };
  }, [page, router]);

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
              {order.items.slice(0, 4).map((item) => <ProductImage key={item.product_id} src={item.image} alt="" sizes="56px" className="h-14 w-14 rounded-lg" />)}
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
    <Pagination page={data.page} pages={data.pages} href={pageHref} />
    </div>
  );
}

export default function OrdersPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl sm:text-4xl">Buyurtmalarim</h1>
      <AccountNav />
      <RequireUser>
        <Suspense>
          <Orders />
        </Suspense>
      </RequireUser>
    </div>
  );
}
