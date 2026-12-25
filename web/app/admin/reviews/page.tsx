"use client";

import Link from "next/link";
import { Suspense } from "react";
import { adminApi } from "@/components/admin/admin-session";
import { Pager, Table } from "@/components/admin/table";
import { useAdminList } from "@/components/admin/use-list";
import { useConfirm } from "@/components/confirm-dialog";
import { ErrorNote, Spinner, tapArea } from "@/components/ui";
import { errorText } from "@/lib/client-api";
import { formatDate } from "@/lib/format";

type Row = {
  id: number; rating: number; title: string | null; comment: string | null; createdAt: string;
  user: { first_name: string; phone_number: string }; product: { id: number; title: string };
};

function Reviews() {
  const list = useAdminList<Row>("/admin/reviews");
  const { data, error, setError } = list;
  const confirm = useConfirm();

  const remove = async (row: Row) => {
    if (!(await confirm({ title: "Sharh oʻchirilsinmi?", text: "U butunlay oʻchiriladi va mahsulot reytingi qayta hisoblanadi.", action: "Oʻchirish" }))) return;
    setError("");
    try {
      await adminApi(`/admin/reviews/${row.id}`, { method: "DELETE" });
      list.reload();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl">Sharhlar</h1>
      <ErrorNote>{error}</ErrorNote>
      {!data ? !error && <Spinner /> : !data.items.length ? <p className="text-ink-soft">Hali sharh yoʻq.</p> : (
        <>
          <Table head={["Mahsulot", "Baho", "Sharh", "Xaridor", "Sana", ""]}>
            {data.items.map((row) => (
              <tr key={row.id} className="align-top">
                <td className="px-3 py-2"><Link href={`/admin/products/${row.product.id}`} className={`${tapArea} font-semibold underline underline-offset-4 hover:text-accent`}>{row.product.title}</Link></td>
                <td className="whitespace-nowrap px-3 py-2">{row.rating} / 5</td>
                <td className="max-w-sm whitespace-pre-line break-words px-3 py-2">{[row.title, row.comment].filter(Boolean).join("\n") || "—"}</td>
                <td className="px-3 py-2">{row.user.first_name} {row.user.phone_number}</td>
                <td className="whitespace-nowrap px-3 py-2">{formatDate(row.createdAt)}</td>
                <td className="px-3 py-2 text-right"><button className={`${tapArea} font-semibold text-block-red hover:underline`} onClick={() => remove(row)}>Oʻchirish</button></td>
              </tr>
            ))}
          </Table>
          <Pager page={data.page} pages={data.pages} onPage={list.setPage} />
        </>
      )}
    </div>
  );
}

export default function AdminReviewsPage() {
  return (
    <Suspense>
      <Reviews />
    </Suspense>
  );
}
