"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { adminApi } from "@/components/admin/admin-session";
import { Table } from "@/components/admin/table";
import { useConfirm } from "@/components/confirm-dialog";
import { Button, ErrorNote, Field, inputStyles, tapArea } from "@/components/ui";
import { errorText } from "@/lib/client-api";
import type { Category } from "@/lib/types";

type Row = Category & { _count: { products: number } };

const slugify = (name: string) =>
  name.toLowerCase().replace(/[ʻʼ'`‘’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const blank = { id: 0, name: "", description: "", sort_order: "" };

export default function AdminCategoriesPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();

  const load = useCallback(() => adminApi<Row[]>("/category/admin/all").then(setItems).catch((e) => setError(errorText(e))), []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setError("");
    try {
      await action();
      await load();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    const sort = form.sort_order === "" ? undefined : Number(form.sort_order);
    if (form.id) {
      // Manzil (slug) tahrirda oʻzgarmaydi: aks holda tarqatilgan havolalar ishlamay qolardi.
      if (await run(() => adminApi(`/category/${form.id}`, { method: "PATCH", body: { name, description: form.description.trim(), sort_order: sort } }))) setForm(blank);
      return;
    }
    const slug = slugify(name);
    if (!slug) return setError("Nomini lotin harflarida yozing: boʻlim manzili shundan yasaladi");
    if (await run(() => adminApi("/category", { body: { name, slug, description: form.description.trim() || undefined, sort_order: sort ?? items.length } }))) setForm(blank);
  };

  // Forma roʻyxat tepasida: uzun roʻyxatda "Tahrirlash" bosilganda u ekrandan tashqarida qolardi.
  const edit = (row: Row) => {
    setForm({ id: row.id, name: row.name, description: row.description ?? "", sort_order: String(row.sort_order) });
    nameInput.current?.focus();
  };
  const setActive = async (row: Row, active: boolean) => {
    if (!active && !(await confirm({ title: `"${row.name}" boʻlimini yashirasizmi?`, text: "Mahsulotlar oʻchirilmaydi.", action: "Yashirish" }))) return;
    run(() => adminApi(`/category/${row.id}`, { method: "PATCH", body: { is_active: active } }));
  };

  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl">Boʻlimlar</h1>
      <form onSubmit={save} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-[1fr_1fr_6rem_auto] sm:items-end">
        <Field label="Nomi"><input ref={nameInput} className={inputStyles} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Tavsif"><input className={inputStyles} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <Field label="Tartibi"><input className={inputStyles} type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></Field>
        <div className="flex gap-2">
          <Button type="submit">{form.id ? "Saqlash" : "Qoʻshish"}</Button>
          {form.id > 0 && <Button type="button" variant="quiet" onClick={() => setForm(blank)}>Bekor qilish</Button>}
        </div>
      </form>
      <ErrorNote>{error}</ErrorNote>
      <Table head={["Nomi", "Manzil", "Mahsulot", "Holat", ""]}>
        {items.map((c) => (
          <tr key={c.id} className={c.is_active ? "" : "text-ink-soft"}>
            <td className="px-3 py-2 font-semibold">{c.name}</td>
            <td className="px-3 py-2 text-ink-soft">/catalog?category={c.slug}</td>
            <td className="px-3 py-2">{c._count.products}</td>
            <td className="px-3 py-2">{c.is_active ? "Koʻrinadi" : "Yashirilgan"}</td>
            <td className="space-x-4 whitespace-nowrap px-3 py-2 text-right">
              <button className={`${tapArea} font-semibold hover:underline`} onClick={() => edit(c)}>Tahrirlash</button>
              <button className={`${tapArea} font-semibold hover:underline ${c.is_active ? "text-block-red" : "text-block-blue"}`} onClick={() => setActive(c, !c.is_active)}>{c.is_active ? "Yashirish" : "Koʻrsatish"}</button>
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
