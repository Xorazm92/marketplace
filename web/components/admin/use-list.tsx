"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { inputStyles } from "@/components/ui";
import { errorText } from "@/lib/client-api";
import type { Page } from "@/lib/types";
import { adminApi } from "./admin-session";

// Admin roʻyxatlari uchun umumiy holat: filtr va sahifa — manzil qatorida, shuning uchun buyurtmadan
// "Orqaga" qaytilganda saqlanadi, menyudagi havola esa ularni tozalaydi. Qidiruv matni URL'ga yozilmaydi:
// unda xaridorning telefon raqami boʻladi. U tarix yozuvining oʻzida (history.state) turadi.
// `list` — qaysi roʻyxatniki: menyudan boshqa roʻyxatga oʻtilganda yangi sahifa eski yozuvni hali koʻrib turadi.
function navigate(list: string, changes: Record<string, string>, q: string) {
  const next = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  const query = next.toString();
  window.history.replaceState({ list, q }, "", query ? `?${query}` : window.location.pathname);
}
const savedSearch = (list: string): string => (window.history.state?.list === list ? window.history.state.q : "");

export function useAdminList<T>(endpoint: string, filters: string[] = []) {
  const search = useSearchParams();
  const [text, setText] = useState(() => savedSearch(endpoint));
  const [q, setQ] = useState(text);
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<Page<T> | null>(null);
  const [error, setError] = useState("");

  const params = new URLSearchParams({ page: /^[1-9]\d{0,5}$/.exec(search.get("page") ?? "")?.[0] ?? "1", limit: "30" });
  for (const key of filters) if (search.get(key)) params.set(key, search.get(key)!);
  if (q) params.set("q", q);
  const query = params.toString();

  useEffect(() => {
    const next = text.trim();
    if (next === q) return;
    const timer = setTimeout(() => {
      setQ(next);
      navigate(endpoint, { page: "" }, next);
    }, 250);
    return () => clearTimeout(timer);
  }, [endpoint, text, q]);

  useEffect(() => {
    // Javoblar yuborilgan tartibda kelmaydi: kechikkan eski javob yangi qidiruv natijasini bosib ketardi.
    let stale = false;
    adminApi<Page<T>>(`${endpoint}?${query}`)
      .then((result) => {
        if (stale) return;
        // Oxirgi sahifadagi yagona qator oʻchirilsa, sahifa boʻsh qoladi — roʻyxat esa boʻsh emas.
        if (!result.items.length && result.page > 1) return navigate(endpoint, { page: result.pages > 1 ? String(result.pages) : "" }, q);
        setData(result);
        setError("");
      })
      .catch((e) => !stale && setError(errorText(e)));
    return () => {
      stale = true;
    };
  }, [endpoint, query, q, version]);

  return {
    data,
    error,
    setError,
    text,
    setText,
    reload: () => setVersion((v) => v + 1),
    filter: (key: string) => search.get(key) ?? "",
    setFilter: (key: string, value: string) => navigate(endpoint, { [key]: value, page: "" }, q),
    setPage: (page: number) => navigate(endpoint, { page: page > 1 ? String(page) : "" }, q),
  };
}

export function SearchBox({ list, label }: { list: { text: string; setText: (text: string) => void }; label: string }) {
  return <input type="search" className={`${inputStyles} max-w-xs`} placeholder={label} aria-label={label} value={list.text} onChange={(e) => list.setText(e.target.value)} maxLength={100} />;
}
