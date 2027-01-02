"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useAdmin } from "@/components/admin/admin-session";
import { Pager, Table } from "@/components/admin/table";
import { SearchBox, useAdminList } from "@/components/admin/use-list";
import { ProductImage } from "@/components/product-card";
import { ButtonLink, ErrorNote, inputStyles, Spinner, tapArea } from "@/components/ui";
import { formatSum } from "@/lib/format";
import type { AdminProduct } from "@/lib/types";

function Products() {
  const list = useAdminList<AdminProduct>("/admin/products", ["status"]);
  const { data, error } = list;
  const canCreate = useAdmin().admin?.role !== "MODERATOR";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl sm:text-4xl">Mahsulotlar</h1>
        {canCreate && <ButtonLink href="/admin/products/new">Mahsulot qoʻshish</ButtonLink>}
      </div>
      <div className="flex flex-wrap gap-2">
        <SearchBox list={list} label="Nomi yoki SKU" />
        <select className={`${inputStyles} w-auto!`} aria-label="Holat" value={list.filter("status")} onChange={(e) => list.setFilter("status", e.target.value)}>
          <option value="">Hammasi</option>
          <option value="active">Sotuvda</option>
          <option value="inactive">Yashirilgan</option>
        </select>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {!data ? !error && <Spinner /> : (
        <>
          <Table head={["", "Nomi", "Boʻlim", "Narx", "Zaxira", "Holat"]}>
            {data.items.map((p) => (
              <tr key={p.id}>
                <td className="w-16 py-2 pl-3"><ProductImage src={p.images[0]?.url} alt="" sizes="48px" className="h-12 w-12 max-w-none rounded-lg text-[10px]" /></td>
                <td className="px-3 py-2">
                  <Link href={`/admin/products/${p.id}`} className={`${tapArea} font-semibold text-ink underline underline-offset-4 hover:text-accent`}>{p.title}</Link>
                  {p.sku && <span className="block text-xs text-ink-soft">{p.sku}</span>}
                </td>
                <td className="px-3 py-2">{p.category?.name ?? "—"}</td>
                <td className="whitespace-nowrap px-3 py-2">{formatSum(p.price)}</td>
                <td className={`px-3 py-2 ${p.stock_quantity === 0 ? "font-semibold text-block-red" : ""}`}>{p.stock_quantity ?? "—"}</td>
                <td className="px-3 py-2">{p.is_active ? "Sotuvda" : "Yashirilgan"}</td>
              </tr>
            ))}
          </Table>
          {!data.items.length && <p className="text-ink-soft">Mahsulot topilmadi.</p>}
          <Pager page={data.page} pages={data.pages} onPage={list.setPage} />
        </>
      )}
    </div>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense>
      <Products />
    </Suspense>
  );
}
