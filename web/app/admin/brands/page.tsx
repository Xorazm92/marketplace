"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { adminApi } from "@/components/admin/admin-session";
import { Table } from "@/components/admin/table";
import { useConfirm } from "@/components/confirm-dialog";
import { Button, ErrorNote, Field, inputStyles, tapArea } from "@/components/ui";
import { errorText } from "@/lib/client-api";

type Brand = { id: number; name: string };

export default function AdminBrandsPage() {
  const [items, setItems] = useState<Brand[] | null>(null);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();

  const load = useCallback(() => adminApi<Brand[]>("/brand").then(setItems).catch((e) => setError(errorText(e))), []);
  useEffect(() => {
    load();
  }, [load]);

  const edit = (brand: Brand | null) => {
    setEditing(brand);
    setName(brand?.name ?? "");
  };
  const run = async (action: () => Promise<unknown>) => {
    setError("");
    try {
      await action();
      edit(null);
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const body = { name: name.trim() };
    run(() => (editing ? adminApi(`/brand/${editing.id}`, { method: "PUT", body }) : adminApi("/brand", { body })));
  };
  const remove = async (brand: Brand) => {
    if (!(await confirm({ title: `"${brand.name}" brendini oʻchirasizmi?`, text: "Mahsulotlar qoladi, lekin ularning brendi boʻsh boʻlib qoladi.", action: "Oʻchirish" }))) return;
    run(() => adminApi(`/brand/${brand.id}`, { method: "DELETE" }));
  };

  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl">Brendlar</h1>
      <form onSubmit={save} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4">
        <div className="min-w-52 flex-1">
          <Field label="Brend nomi"><input ref={input} className={inputStyles} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={50} /></Field>
        </div>
        <Button type="submit">{editing ? "Saqlash" : "Qoʻshish"}</Button>
        {editing && <Button type="button" variant="quiet" onClick={() => edit(null)}>Bekor qilish</Button>}
      </form>
      <ErrorNote>{error}</ErrorNote>
      {items?.length === 0 && <p className="text-ink-soft">Hali brend yoʻq. Qoʻshilgan brend mahsulot formasida tanlanadi.</p>}
      {!!items?.length && (
        <Table head={["Nomi", ""]}>
          {items.map((brand) => (
            <tr key={brand.id}>
              <td className="px-3 py-2 font-semibold">{brand.name}</td>
              <td className="space-x-4 px-3 py-2 text-right">
                <button className={`${tapArea} font-semibold hover:underline`} onClick={() => { edit(brand); input.current?.focus(); }}>Tahrirlash</button>
                <button className={`${tapArea} font-semibold text-block-red hover:underline`} onClick={() => remove(brand)}>Oʻchirish</button>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
