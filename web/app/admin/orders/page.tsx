"use client";

import Link from "next/link";
import { Suspense } from "react";
import { Pager, Table } from "@/components/admin/table";
import { SearchBox, useAdminList } from "@/components/admin/use-list";
import { StatusBadge } from "@/components/order-status";
import { ErrorNote, inputStyles, Spinner, tapArea } from "@/components/ui";
import { formatDate, formatSum, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { AdminOrder } from "@/lib/types";

function Orders() {
  const list = useAdminList<AdminOrder>("/admin/orders", ["status"]);
  const { data, error } = list;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl">Buyurtmalar</h1>
      <div className="flex flex-wrap gap-2">
        <SearchBox list={list} label="Raqam yoki telefon" />
        <select className={`${inputStyles} w-auto!`} aria-label="Holat" value={list.filter("status")} onChange={(e) => list.setFilter("status", e.target.value)}>
          <option value="">Barcha holatlar</option>
          {Object.entries(ORDER_STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {!data ? !error && <Spinner /> : (
        <>
          <Table head={["Raqam", "Xaridor", "Sana", "Summa", "Toʻlov", "Holat"]}>
            {data.items.map((o) => (
              <tr key={o.id}>
                <td className="px-3 py-2"><Link href={`/admin/orders/${o.id}`} className={`${tapArea} font-semibold text-ink underline underline-offset-4 hover:text-accent`}>{o.order_number}</Link></td>
                <td className="px-3 py-2">{o.user.first_name} {o.user.phone_number}</td>
                <td className="px-3 py-2 whitespace-nowrap">{formatDate(o.createdAt)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{formatSum(o.final_amount)}</td>
                <td className="px-3 py-2">{PAYMENT_METHOD_LABEL[o.payment_method]} <StatusBadge status={o.payment_status} kind="payment" /></td>
                <td className="px-3 py-2"><StatusBadge status={o.status} /></td>
              </tr>
            ))}
          </Table>
          {!data.items.length && <p className="text-ink-soft">Buyurtma topilmadi.</p>}
          <Pager page={data.page} pages={data.pages} onPage={list.setPage} />
        </>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}
