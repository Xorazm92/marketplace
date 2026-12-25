"use client";

export type SessionKind = "user" | "admin";
type Tokens = { access_token: string; refresh_token: string };

export const KEY: Record<SessionKind, string> = { user: "inbola.session", admin: "inbola.admin" };
const REFRESH_PATH: Record<SessionKind, string> = { user: "/auth/refresh", admin: "/admin/auth/refresh" };

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// Token localStorageʼda: MVP uchun qabul qilingan xavf (docs/QUALITY_BAR.md, M5).
export function getTokens(kind: SessionKind): Tokens | null {
  try {
    const raw = localStorage.getItem(KEY[kind]);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

export function setTokens(kind: SessionKind, tokens: Tokens | null) {
  try {
    if (tokens) localStorage.setItem(KEY[kind], JSON.stringify({ access_token: tokens.access_token, refresh_token: tokens.refresh_token }));
    else localStorage.removeItem(KEY[kind]);
  } catch {
    /* xususiy rejim: sessiya faqat shu sahifa uchun */
  }
  window.dispatchEvent(new Event(`inbola:${kind}-session`));
}

// Bir vaqtda kelgan bir nechta 401 bitta refreshʼni kutadi — aks holda rotatsiya
// tufayli ikkinchi refresh eski tokenni yuborib sessiyani oʻchirib yuborardi.
const inflight: Partial<Record<SessionKind, Promise<boolean>>> = {};

// Xuddi shu poyga oynalar orasida ham bor (localStorage umumiy), shuning uchun yangilash brauzer
// boʻylab navbat bilan ketadi. navigator.locks faqat HTTPS/localhostʼda mavjud.
const exclusive = <T,>(name: string, job: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request(name, job) as Promise<T>) : job();

async function refresh(kind: SessionKind, staleAccess: string): Promise<boolean> {
  inflight[kind] ??= exclusive(`${KEY[kind]}.refresh`, async () => {
    const tokens = getTokens(kind);
    if (!tokens) return false;
    // Navbat kutilguncha boshqa oyna yangilab boʻlgan.
    if (tokens.access_token !== staleAccess) return true;
    const res = await fetch(`/api/v1${REFRESH_PATH[kind]}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: tokens.refresh_token }),
    });
    // Server vaqtincha ishlamayapti (deploy, 429): refresh token hali yaroqli. Sessiya oʻchirilsa,
    // har deployʼda xaridorlar chiqib ketib, qayta kirish uchun pullik SMS soʻrardi.
    if (res.status >= 500 || res.status === 429) {
      throw new ApiError("Server vaqtincha javob bermayapti, birozdan keyin qayta urinib koʻring", res.status);
    }
    if (!res.ok) {
      // Boshqa oyna yozgan localStorage bu oynaga navbat boʻshaganidan biroz keyin yetib kelishi mumkin:
      // unda eski token yuborilgan boʻladi. Yangi sessiya oʻchirilmaydi, u bilan davom etiladi.
      const current = getTokens(kind);
      if (current && current.refresh_token !== tokens.refresh_token) return true;
      setTokens(kind, null);
      return false;
    }
    setTokens(kind, await res.json());
    return true;
  }).finally(() => delete inflight[kind]);
  return inflight[kind]!;
}

type Options = { method?: string; body?: unknown; kind?: SessionKind; form?: FormData };

export async function api<T = unknown>(path: string, options: Options = {}, retried = false): Promise<T> {
  const kind = options.kind ?? "user";
  const tokens = getTokens(kind);
  const headers: Record<string, string> = {};
  if (tokens) headers.Authorization = `Bearer ${tokens.access_token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`/api/v1${path}`, {
    method: options.method ?? (options.body !== undefined || options.form ? "POST" : "GET"),
    headers,
    body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
  });

  if (res.status === 401 && tokens && !retried && (await refresh(kind, tokens.access_token))) {
    return api<T>(path, options, true);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = Array.isArray(data?.message) ? data.message.join(". ") : data?.message;
    throw new ApiError(message || "Soʻrov bajarilmadi, qayta urinib koʻring", res.status);
  }
  return (res.status === 204 ? null : res.json()) as Promise<T>;
}

// Manzildagi raqam: notoʻgʻrisi serverga yuborilmaydi — sahifa "topilmadi" deydi, ingliz tilidagi 400 yoki 500 emas.
export const isId = (value: string) => /^[1-9]\d{0,8}$/.test(value);

export const isMissing = (error: unknown) => error instanceof ApiError && error.status === 404;
// Roʻyxat sahifasi raqami (?page=): yaroqsizi — birinchi sahifa.
export const pageNumber = (value: string | null) => Number(/^[1-9]\d{0,5}$/.exec(value ?? "")?.[0] ?? 1);

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Kutilmagan xato";
}
