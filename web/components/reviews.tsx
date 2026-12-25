"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/client-api";
import { formatDate } from "@/lib/format";
import type { Page, Review, ReviewStats } from "@/lib/types";
import { useConfirm } from "./confirm-dialog";
import { Stars } from "./product-card";
import { useSession } from "./session";
import { Button, ErrorNote, Field, inputStyles, tapArea } from "./ui";

// Birinchi sahifa serverda shu son bilan soʻraladi (serverApi.reviews).
const PAGE_SIZE = 20;

type Mine = { id: number; rating: number; comment: string | null };

// Baholar taqsimoti: oʻrtacha son yakka oʻzi "hammaga yoqqan"mi yoki "bahsli"mi — bildirmaydi.
function Summary({ stats }: { stats: ReviewStats }) {
  return (
    <div className="space-y-4 rounded-2xl bg-paper p-5">
      <p className="flex items-center gap-3">
        <span className="font-display text-5xl leading-none">{stats.average}</span>
        <span className="space-y-1">
          <Stars value={stats.average ?? 0} size="h-5 w-5" />
          <span className="block text-sm text-ink-soft">{stats.count} ta sharh</span>
        </span>
      </p>
      <ul className="space-y-1.5 text-sm">
        {[5, 4, 3, 2, 1].map((n) => {
          const count = Number(stats.distribution[n] ?? 0);
          return (
            <li key={n} className="grid grid-cols-[1rem_1fr_2rem] items-center gap-2">
              <span className="sr-only">{n} baho: {count} ta</span>
              <span aria-hidden="true">{n}</span>
              <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-ink" style={{ width: `${stats.count ? (count / stats.count) * 100 : 0}%` }} /></span>
              <span aria-hidden="true" className="text-right text-ink-soft">{count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
export function Reviews({ productId, initial, stats }: { productId: number; initial: Review[]; stats: ReviewStats }) {
  const { user } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Xaridorning shu mahsulotga yozgan sharhi (id). Server bitta mahsulotga bitta sharh qabul qiladi —
  // sharhi bor xaridorga "Sharh yozish" koʻrsatilsa, ikkinchi urinish faqat xato bilan tugardi.
  const [mine, setMine] = useState<Mine | null>(null);
  const [older, setOlder] = useState<{ page: number; items: Review[] }>({ page: 1, items: [] });
  const confirm = useConfirm();

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api<Array<Mine & { product_id: number }>>("/reviews/mine")
      .then((list) => {
        if (!cancelled) setMine(list.find((review) => review.product_id === productId) ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user, productId]);
  const own = user ? mine : null;
  const ownId = own?.id ?? null;

  const edit = () => {
    setRating(own?.rating ?? 5);
    setComment(own?.comment ?? "");
    setError("");
    setOpen(true);
  };
  const remove = async () => {
    if (!own || !(await confirm({ title: "Sharhingiz oʻchirilsinmi?", action: "Oʻchirish" }))) return;
    setBusy(true);
    setError("");
    try {
      await api(`/reviews/${own.id}`, { method: "DELETE" });
      setMine(null);
      setOlder({ page: 1, items: [] });
      setOpen(false);
      setComment("");
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setMine(
        own
          ? await api<Mine>(`/reviews/${own.id}`, { method: "PATCH", body: { rating, comment: comment.trim() } })
          : await api<Mine>("/reviews", { body: { product_id: productId, rating, comment: comment.trim() || undefined } }),
      );
      setOlder({ page: 1, items: [] });
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const showOlder = async () => {
    setBusy(true);
    setError("");
    try {
      const next = await api<Page<Review>>(`/reviews/product/${productId}?limit=${PAGE_SIZE}&page=${older.page + 1}`);
      setOlder({ page: next.page, items: [...older.items, ...next.items] });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  // Shu orada yangi sharh qoʻshilsa, sahifalar suriladi va bitta sharh ikki marta kelishi mumkin.
  const shown = [...new Map([...initial, ...older.items].map((review) => [review.id, review])).values()];

  return (
    <section className="space-y-5 border-t border-line pt-8" aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="scroll-mt-24 text-xl font-bold sm:text-2xl">Sharhlar</h2>
      <div className={stats.count > 0 ? "grid gap-6 lg:grid-cols-[300px_1fr] lg:gap-12" : ""}>
        {stats.count > 0 && <div className="lg:self-start"><Summary stats={stats} /></div>}
        <div className="space-y-4">
          {user && ownId == null && !open && (
            <Button variant="secondary" onClick={edit}>Sharh yozish</Button>
          )}
          {own && !open && (
            <div className="flex gap-4 text-sm font-semibold">
              <button className={`${tapArea} underline underline-offset-4`} onClick={edit}>Sharhimni tahrirlash</button>
              <button className={`${tapArea} text-block-red hover:underline`} onClick={remove} disabled={busy}>Sharhimni oʻchirish</button>
            </div>
          )}
          {!open && <ErrorNote>{error}</ErrorNote>}
          {open && (
            <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-5">
              <fieldset>
                <legend className="mb-1 text-sm font-semibold">Baho</legend>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" aria-pressed={n <= rating} aria-label={`${n} yulduz`} onClick={() => setRating(n)} className={`grid h-11 w-11 place-items-center text-3xl leading-none ${n <= rating ? "text-ink" : "text-[#d6d6d6]"}`}>
                      ★
                    </button>
                  ))}
                </div>
              </fieldset>
              <Field label="Fikringiz">
                <textarea className={inputStyles} rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
              </Field>
              <ErrorNote>{error}</ErrorNote>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy}>{busy ? "Yuborilmoqda" : own ? "Saqlash" : "Sharhni yuborish"}</Button>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Bekor qilish</Button>
              </div>
            </form>
          )}

          {shown.length ? (
            <ul className="divide-y divide-line">
              {shown.map((review) => (
                <li key={review.id} className="space-y-2 py-5 first:pt-0">
                  <span role="img" aria-label={`${review.rating} yulduz`} className="block"><Stars value={review.rating} size="h-4 w-4" /></span>
                  {review.title && <p className="font-semibold">{review.title}</p>}
                  {review.comment && <p className="max-w-prose whitespace-pre-line [overflow-wrap:anywhere]">{review.comment}</p>}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className="font-semibold">{review.user.first_name || "Xaridor"}</span>
                    {review.is_verified && <span className="text-price">Xarid qilgan</span>}
                    <span className="text-ink-soft">{formatDate(review.createdAt)}</span>
                    {review.id === ownId && <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold">Sizning sharhingiz</span>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-soft">Hali sharh yoʻq. Mahsulotni olgan xaridorlar sharh qoldira oladi.</p>
          )}
          {older.page * PAGE_SIZE < stats.count && <Button variant="secondary" onClick={showOlder} disabled={busy}>Yana koʻrsatish</Button>}
        </div>
      </div>
    </section>
  );
}
