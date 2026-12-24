"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/client-api";
import { formatDate } from "@/lib/format";
import type { Review, ReviewStats } from "@/lib/types";
import { useSession } from "./session";
import { Button, ErrorNote, Field, inputStyles } from "./ui";

type Mine = { id: number; rating: number; comment: string | null };

function Stars({ value, label }: { value: number; label?: string }) {
  return (
    <span aria-label={label ?? `${value} yulduz`} className="whitespace-nowrap text-ink">
      {"★".repeat(Math.round(value))}
      <span className="text-line">{"★".repeat(5 - Math.round(value))}</span>
    </span>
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
    if (!own || !confirm("Sharhingiz oʻchirilsinmi?")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/reviews/${own.id}`, { method: "DELETE" });
      setMine(null);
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
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4 border-t border-line pt-8" aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="reviews-title" className="text-2xl font-bold">Sharhlar</h2>
        {stats.count > 0 && (
          <p className="text-lg">
            <Stars value={stats.average ?? 0} label={`Oʻrtacha ${stats.average} yulduz`} /> <span className="font-semibold">{stats.average}</span>
            <span className="text-ink-soft"> ({stats.count} ta)</span>
          </p>
        )}
      </div>

      {user && ownId == null && !open && (
        <Button variant="secondary" onClick={edit}>Sharh yozish</Button>
      )}
      {own && !open && (
        <div className="flex gap-4 text-sm font-semibold">
          <button className="underline underline-offset-4" onClick={edit}>Sharhimni tahrirlash</button>
          <button className="text-block-red hover:underline" onClick={remove} disabled={busy}>Sharhimni oʻchirish</button>
        </div>
      )}
      {!open && <ErrorNote>{error}</ErrorNote>}
      {open && (
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-white p-4">
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Baho</legend>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-pressed={n <= rating} aria-label={`${n} yulduz`} onClick={() => setRating(n)} className={`text-3xl ${n <= rating ? "text-ink" : "text-line"}`}>
                  ★
                </button>
              ))}
            </div>
          </fieldset>
          <Field label="Fikringiz">
            <textarea className={inputStyles} rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{busy ? "Yuborilmoqda" : own ? "Saqlash" : "Sharhni yuborish"}</Button>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Bekor qilish</Button>
          </div>
        </form>
      )}

      {initial.length ? (
        <ul className="space-y-3">
          {initial.map((review) => (
            <li key={review.id} className="rounded-2xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Stars value={review.rating} />
                <span className="font-semibold">{review.user.first_name || "Xaridor"}</span>
                {review.is_verified && <span className="text-block-green">Xarid qilgan</span>}
                {review.id === ownId && <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold">Sizning sharhingiz</span>}
                <span className="text-ink-soft">{formatDate(review.createdAt)}</span>
              </div>
              {review.title && <p className="mt-1 font-semibold">{review.title}</p>}
              {review.comment && <p className="mt-1 max-w-prose whitespace-pre-line">{review.comment}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-soft">Hali sharh yoʻq. Mahsulotni olgan xaridorlar sharh qoldira oladi.</p>
      )}
    </section>
  );
}
