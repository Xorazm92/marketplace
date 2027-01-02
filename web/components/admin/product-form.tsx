"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { adminApi, useAdmin } from "./admin-session";
import { useConfirm } from "@/components/confirm-dialog";
import { Button, ErrorNote, Field, inputStyles } from "@/components/ui";
import { ProductImage } from "@/components/product-card";
import { errorText } from "@/lib/client-api";
import type { AdminProduct, Category } from "@/lib/types";

type Brand = { id: number; name: string };
// Xabar oʻzi tegishli boʻlim ostida chiqadi: zaxira yoki rasm xatosi uzun formaning oxirida koʻrinmay qolardi.
type Notice = { at: "form" | "stock" | "images"; text: string; failed: boolean };

// Serverdagi chegara (multer.config.ts). Oldindan tekshiriladi: server javobi ingliz tilida va 5 MB dan
// katta fayl behuda yuklanardi.
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_IMAGES = 10;

const empty = {
  title: "", description: "", short_description: "", price: "", original_price: "", category_id: "", brand_id: "", sku: "",
  recommended_age_min: "", recommended_age_max: "", material: "", safety_warnings: "", choking_hazard: false,
  min_order_quantity: "1", max_order_quantity: "", is_active: true, is_featured: false,
};

function toForm(p: AdminProduct): typeof empty {
  const s = (v: unknown) => (v == null ? "" : String(v));
  return {
    title: p.title, description: p.description, short_description: s(p.short_description), price: s(p.price), original_price: s(p.original_price),
    category_id: s(p.category_id), brand_id: s(p.brand_id), sku: s(p.sku), recommended_age_min: s(p.recommended_age_min), recommended_age_max: s(p.recommended_age_max),
    material: s(p.material), safety_warnings: s(p.safety_warnings), choking_hazard: p.choking_hazard, min_order_quantity: s(p.min_order_quantity),
    max_order_quantity: s(p.max_order_quantity), is_active: p.is_active, is_featured: p.is_featured,
  };
}

// Raqamli maydonlar raqamga aylantiriladi. Boʻsh ixtiyoriy maydon: yaratishda yuborilmaydi,
// tahrirlashda esa `null` yuboriladi — aks holda maydonni boʻshatib boʻlmasdi (PATCH yuborilmagan
// maydonni oʻzgartirmaydi va masalan eski narx/chegirma abadiy qolardi).
// `withPrice=false` — moderator: narx maydonlari umuman yuborilmaydi (server 403 qaytaradi).
function toPayload(f: typeof empty, editing: boolean, withPrice: boolean) {
  const blank = editing ? null : undefined;
  const num = (v: string) => (v === "" ? blank : Number(v));
  const str = (v: string) => (v.trim() === "" ? blank : v.trim());
  return {
    title: f.title.trim(), description: f.description.trim(), short_description: str(f.short_description),
    ...(withPrice ? { price: Number(f.price), original_price: num(f.original_price) } : {}),
    category_id: num(f.category_id), brand_id: num(f.brand_id), sku: str(f.sku),
    recommended_age_min: num(f.recommended_age_min), recommended_age_max: num(f.recommended_age_max), material: str(f.material),
    safety_warnings: str(f.safety_warnings), choking_hazard: f.choking_hazard,
    // Bazada majburiy: boʻsh qolsa oʻzgartirilmaydi.
    min_order_quantity: f.min_order_quantity === "" ? undefined : Number(f.min_order_quantity),
    max_order_quantity: num(f.max_order_quantity), is_active: f.is_active, is_featured: f.is_featured,
  };
}

export function ProductForm({ product, onSaved }: { product?: AdminProduct; onSaved?: (product: AdminProduct) => void }) {
  const router = useRouter();
  // Moderator kontentni tahrirlaydi; narx, zaxira va oʻchirish — admin ishi (toʻsiq serverda).
  const moderator = useAdmin().admin?.role === "MODERATOR";
  const [form, setForm] = useState(product ? toForm(product) : empty);
  const [current, setCurrent] = useState(product);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [stock, setStock] = useState(String(product?.stock_quantity ?? 0));
  // Admin ekranda koʻrgan qoldiq. `current` dan olinmaydi: saqlash yoki rasm yuklash javobi uni yangilaydi,
  // maydondagi son esa eski qoladi — shu orada sotilgan dona zaxiraga "qaytib" qolardi.
  const [seenStock, setSeenStock] = useState(product?.stock_quantity ?? 0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const confirm = useConfirm();

  useEffect(() => {
    adminApi<Category[]>("/category").then(setCategories).catch(() => undefined);
    adminApi<Brand[]>("/brand").then((b) => setBrands(Array.isArray(b) ? b : [])).catch(() => undefined);
  }, []);

  const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const target = e.target as HTMLInputElement;
    setForm((f) => ({ ...f, [key]: target.type === "checkbox" ? target.checked : target.value }));
    setNotice(null);
  };

  const run = async (at: Notice["at"], action: () => Promise<void>, done: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setNotice({ at, text: done, failed: false });
    } catch (e) {
      setNotice({ at, text: errorText(e), failed: true });
    } finally {
      setBusy(false);
    }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    run("form", async () => {
      if (current) {
        const saved = await adminApi<AdminProduct>(`/admin/products/${current.id}`, { method: "PATCH", body: toPayload(form, true, !moderator) });
        setCurrent(saved);
        onSaved?.(saved);
      } else {
        const created = await adminApi<AdminProduct>("/admin/products", { body: toPayload(form, false, true) });
        router.replace(`/admin/products/${created.id}`);
      }
    }, "Saqlandi");
  };

  // Server faqat biz koʻrgan qiymat hali oʻzgarmagan boʻlsa yozadi (expected_quantity): sahifa
  // ochiq turganda buyurtma tushgan boʻlsa, kiritilgan son sotilgan donani "qaytarib" qoʻymaydi.
  const showStock = (fresh: AdminProduct) => {
    setCurrent(fresh);
    setSeenStock(fresh.stock_quantity ?? 0);
    setStock(String(fresh.stock_quantity ?? 0));
  };
  const saveStock = (event: React.FormEvent) => {
    event.preventDefault();
    run("stock", async () => {
      try {
        showStock(
          await adminApi<AdminProduct>(`/admin/products/${current!.id}/stock`, {
            method: "PUT",
            body: { stock_quantity: Number(stock), expected_quantity: seenStock },
          }),
        );
      } catch (e) {
        // Rad etilgan boʻlsa ekrandagi eski son yangilanadi — admin haqiqiy qoldiqni koʻrib qayta kiritadi.
        const fresh = await adminApi<AdminProduct>(`/admin/products/${current!.id}`).catch(() => null);
        if (fresh) showStock(fresh);
        throw e;
      }
    }, "Zaxira yangilandi");
  };

  const upload = (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? []);
    // Boʻshatilmasa, xatodan keyin aynan shu fayl qayta tanlanganda brauzer hech narsa xabar qilmaydi.
    input.value = "";
    if (!files.length) return;
    const big = files.find((file) => file.size > MAX_IMAGE);
    const refused = big ? `"${big.name}" 5 MB dan katta` : files.length > MAX_IMAGES ? `Bir martada ${MAX_IMAGES} tagacha rasm yuklash mumkin` : "";
    if (refused) return setNotice({ at: "images", text: refused, failed: true });
    const data = new FormData();
    files.forEach((file) => data.append("images", file));
    run("images", async () => setCurrent(await adminApi<AdminProduct>(`/admin/products/${current!.id}/images`, { form: data })), "Rasm yuklandi");
  };

  const makeCover = (imageId: number) =>
    run("images", async () => setCurrent(await adminApi<AdminProduct>(`/admin/products/${current!.id}/images/${imageId}/primary`, { method: "PUT" })), "Muqova oʻzgardi");

  const removeImage = async (imageId: number) => {
    if (!(await confirm({ title: "Rasm oʻchirilsinmi?", text: "Fayl serverdan ham oʻchadi.", action: "Oʻchirish" }))) return;
    run("images", async () => setCurrent(await adminApi<AdminProduct>(`/admin/products/${current!.id}/images/${imageId}`, { method: "DELETE" })), "Rasm oʻchirildi");
  };

  const remove = async () => {
    if (!(await confirm({ title: "Mahsulotni oʻchirasizmi?", text: "Eski buyurtmalarda u saqlanib qoladi.", action: "Oʻchirish" }))) return;
    run("form", async () => {
      await adminApi(`/admin/products/${current!.id}`, { method: "DELETE" });
      router.replace("/admin/products");
    }, "Oʻchirildi");
  };

  const result = (at: Notice["at"]) =>
    notice?.at === at && (notice.failed ? <ErrorNote>{notice.text}</ErrorNote> : <p role="status" className="text-sm font-semibold text-block-green">{notice.text}</p>);
  // Yashirilgan boʻlim ochiq roʻyxatda yoʻq: mahsulot boʻlimsizdek ("Tanlanmagan") koʻrinardi.
  const hidden = current?.category && !categories?.some((c) => c.id === current.category!.id) ? current.category : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-line bg-white p-5">
        <Field label="Nomi"><input className={inputStyles} value={form.title} onChange={set("title")} required minLength={2} maxLength={200} /></Field>
        <Field label="Qisqa tavsif" hint="Kartada va qidiruvda koʻrinadi"><input className={inputStyles} value={form.short_description} onChange={set("short_description")} maxLength={300} /></Field>
        <Field label="Toʻliq tavsif"><textarea className={inputStyles} rows={6} value={form.description} onChange={set("description")} required /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Narx, soʻm"><input className={inputStyles} type="number" min={1} step="0.01" value={form.price} onChange={set("price")} required disabled={moderator} /></Field>
          <Field label="Eski narx" hint="Chegirma koʻrsatish uchun"><input className={inputStyles} type="number" min={1} step="0.01" value={form.original_price} onChange={set("original_price")} disabled={moderator} /></Field>
          <Field label="Boʻlim">
            <select className={inputStyles} value={form.category_id} onChange={set("category_id")}>
              <option value="">Tanlanmagan</option>
              {hidden && <option value={hidden.id}>{hidden.name}{categories ? " (yashirilgan)" : ""}</option>}
              {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Brend">
            <select className={inputStyles} value={form.brand_id} onChange={set("brand_id")}>
              <option value="">Tanlanmagan</option>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Yoshdan, oy" hint="Masalan 36 = 3 yosh"><input className={inputStyles} type="number" min={0} value={form.recommended_age_min} onChange={set("recommended_age_min")} /></Field>
          <Field label="Yoshgacha, oy"><input className={inputStyles} type="number" min={0} value={form.recommended_age_max} onChange={set("recommended_age_max")} /></Field>
          <Field label="Material"><input className={inputStyles} value={form.material} onChange={set("material")} maxLength={100} /></Field>
          <Field label="SKU"><input className={inputStyles} value={form.sku} onChange={set("sku")} maxLength={60} /></Field>
          <Field label="Kamida, dona"><input className={inputStyles} type="number" min={1} value={form.min_order_quantity} onChange={set("min_order_quantity")} /></Field>
          <Field label="Koʻpi bilan, dona"><input className={inputStyles} type="number" min={1} value={form.max_order_quantity} onChange={set("max_order_quantity")} /></Field>
        </div>
        <Field label="Xavfsizlik ogohlantirishi"><textarea className={inputStyles} rows={2} value={form.safety_warnings} onChange={set("safety_warnings")} maxLength={1000} /></Field>
        <div className="flex flex-wrap gap-5 text-sm font-semibold">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.choking_hazard} onChange={set("choking_hazard")} /> Mayda qismlar bor</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={set("is_active")} /> Sotuvda</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_featured} onChange={set("is_featured")} /> Tavsiya etiladi</label>
        </div>
        {result("form")}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{current ? "Saqlash" : "Yaratish"}</Button>
          {current && !moderator && <Button type="button" variant="danger" onClick={remove} disabled={busy}>Oʻchirish</Button>}
        </div>
      </form>

      {current ? (
        <aside className="space-y-4">
          {!moderator && (
            <section className="space-y-2 rounded-2xl border border-line bg-white p-4">
              <h2 className="font-sans text-base font-bold">Omborda</h2>
              {/* Alohida forma: boʻsh maydonni brauzer oʻtkazmaydi — ilgari u jimgina 0 dona boʻlib saqlanardi. */}
              <form onSubmit={saveStock} className="flex gap-2">
                <input className={inputStyles} type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} required aria-label="Zaxira soni" />
                <Button type="submit" variant="secondary" disabled={busy}>Yangilash</Button>
              </form>
              {result("stock")}
            </section>
          )}
          <section className="space-y-2 rounded-2xl border border-line bg-white p-4">
            <h2 className="font-sans text-base font-bold">Rasmlar</h2>
            <div className="grid grid-cols-3 gap-2">
              {/* Server muqovani birinchi qaytaradi; asosiysi oʻchirilgan boʻlsa ham xaridor aynan birinchisini koʻradi. */}
              {current.images.map((image, index) => (
                <div key={image.id} className="relative text-center text-xs font-semibold">
                  <ProductImage src={image.url} alt="" sizes="160px" className="aspect-square w-full rounded-lg border border-line" />
                  <button type="button" className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-white text-lg leading-none text-block-red shadow-[0_1px_4px_rgba(34,34,34,0.25)] disabled:opacity-50" onClick={() => removeImage(image.id)} disabled={busy} aria-label="Rasmni oʻchirish">×</button>
                  {index === 0
                    ? <p className="py-2 text-block-green">Muqova</p>
                    : <button type="button" className="w-full py-2 hover:underline disabled:opacity-50" onClick={() => makeCover(image.id)} disabled={busy} aria-label={`Muqova qilish: ${index + 1}-rasm`}>Muqova qilish</button>}
                </div>
              ))}
            </div>
            <label className="block cursor-pointer rounded-xl border-2 border-dashed border-line p-3 text-center text-sm font-semibold hover:border-ink">
              Rasm yuklash (JPG, PNG, WEBP, 5 MB gacha)
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => upload(e.target)} disabled={busy} />
            </label>
            {result("images")}
          </section>
        </aside>
      ) : (
        <p className="text-sm text-ink-soft">Rasm va zaxira mahsulot yaratilgandan keyin qoʻshiladi.</p>
      )}
    </div>
  );
}
