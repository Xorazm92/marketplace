"use client";

import { Suspense } from "react";
import { adminApi } from "@/components/admin/admin-session";
import { Pager, Table } from "@/components/admin/table";
import { SearchBox, useAdminList } from "@/components/admin/use-list";
import { useConfirm } from "@/components/confirm-dialog";
import { ErrorNote, Spinner, tapArea } from "@/components/ui";
import { errorText } from "@/lib/client-api";
import { formatDate } from "@/lib/format";

type Row = { id: number; phone_number: string; first_name: string; last_name: string; is_active: boolean; createdAt: string; _count: { orders: number } };

function Users() {
  const list = useAdminList<Row>("/admin/users");
  const { data, error, setError } = list;
  const confirm = useConfirm();

  const toggle = async (user: Row) => {
    if (user.is_active && !(await confirm({ title: `${user.phone_number} bloklansinmi?`, text: "U tizimdan chiqariladi va qayta kira olmaydi.", action: "Bloklash" }))) return;
    try {
      await adminApi(`/admin/users/${user.id}/active`, { method: "PATCH", body: { is_active: !user.is_active } });
      list.reload();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl">Xaridorlar</h1>
      <SearchBox list={list} label="Telefon yoki ism" />
      <ErrorNote>{error}</ErrorNote>
      {!data ? !error && <Spinner /> : (
        <>
          <Table head={["Telefon", "Ism", "Buyurtmalar", "Roʻyxatdan oʻtgan", ""]}>
            {data.items.map((u) => (
              <tr key={u.id} className={u.is_active ? "" : "text-ink-soft"}>
                <td className="px-3 py-2">{u.phone_number}</td>
                <td className="px-3 py-2">{u.first_name} {u.last_name}</td>
                <td className="px-3 py-2">{u._count.orders}</td>
                <td className="px-3 py-2">{formatDate(u.createdAt)}</td>
                <td className="px-3 py-2 text-right">
                  <button className={`${tapArea} font-semibold hover:underline ${u.is_active ? "text-block-red" : "text-block-blue"}`} onClick={() => toggle(u)}>
                    {u.is_active ? "Bloklash" : "Blokdan chiqarish"}
                  </button>
                </td>
              </tr>
            ))}
          </Table>
          {!data.items.length && <p className="text-ink-soft">Xaridor topilmadi.</p>}
          <Pager page={data.page} pages={data.pages} onPage={list.setPage} />
        </>
      )}
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense>
      <Users />
    </Suspense>
  );
}
