"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, errorText } from "@/lib/client-api";
import type { User } from "@/lib/types";
import { LogoMark } from "@/components/logo";
import { useSession } from "@/components/session";
import { Button, ErrorNote, Field, inputStyles } from "@/components/ui";

// Faqat ichki manzilga qaytaramiz: `next=https://...` bilan tashqi saytga yoʻnaltirib boʻlmasin.
// Satr boshini tekshirish yetmaydi: brauzer `/\evil.com` ni ham `//evil.com` deb oʻqiydi,
// shuning uchun manzil brauzerning oʻzi bilan tahlil qilinib, origin solishtiriladi.
function safeTarget(next: string | null): string {
  if (!next || !next.startsWith("/")) return "/";
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : "/";
  } catch {
    return "/";
  }
}

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { user, signIn } = useSession();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [firstName, setFirstName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Kod tasdiqlanganda ham, allaqachon kirgan xaridor bu sahifani ochganda ham (eski havola, "Orqaga").
  useEffect(() => {
    if (user) router.replace(safeTarget(next));
  }, [user, next, router]);

  // Server bitta raqamga daqiqasiga bitta kod yuboradi (OtpService) — tugma shu vaqtda oʻchiq turadi.
  // Qolgan vaqt tugash paytidan hisoblanadi: xaridor SMS ilovasiga oʻtganda brauzer taymerlarni sekinlashtiradi
  // va "har soniyada bittadan kamaytirish" bir daqiqa oʻtgan boʻlsa ham tugmani oʻchiq ushlab turardi.
  const [resendAt, setResendAt] = useState(0);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!resendAt) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setWait(left);
      if (!left) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  const sendCode = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/otp/send", { body: { phone_number: phone } });
      setStep("code");
      setCode("");
      setWait(60);
      setResendAt(Date.now() + 60_000);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api<{ user: User; access_token: string; refresh_token: string; is_new: boolean }>("/auth/otp/verify", {
        body: { phone_number: phone, code, first_name: firstName || undefined },
      });
      signIn(res, res.user);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6 rounded-3xl sm:my-8 sm:border sm:border-line sm:p-10">
      <div className="space-y-3 text-center">
        <LogoMark className="mx-auto h-14 w-14" />
        <h1 className="text-3xl sm:text-4xl">Kirish</h1>
        {step === "phone" && <p className="text-ink-soft">Savat, sevimlilar va buyurtmalaringiz bitta raqamda saqlanadi. Parol shart emas.</p>}
      </div>
      {step === "phone" ? (
        <form onSubmit={sendCode} className="space-y-4">
          <Field label="Telefon raqam" hint="Raqamingizga 6 xonali kod yuboramiz">
            <input className={inputStyles} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="+998 90 123 45 67" required />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Yuborilmoqda" : "Kod olish"}</Button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <p className="text-center text-ink-soft">
            Kod {phone} raqamiga yuborildi.{" "}
            <button type="button" className="font-semibold text-ink underline underline-offset-4 hover:text-accent" onClick={() => { setStep("phone"); setError(""); }}>Raqamni oʻzgartirish</button>
          </p>
          <Field label="SMS kod">
            <input className={`${inputStyles} text-2xl tracking-[0.4em]`} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required autoFocus />
          </Field>
          <Field label="Ismingiz" hint="Birinchi marta kirayotgan boʻlsangiz">
            <input className={inputStyles} value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" disabled={busy || code.length !== 6} className="w-full">{busy ? "Tekshirilmoqda" : "Kirish"}</Button>
          <button type="button" disabled={busy || wait > 0} onClick={() => sendCode()} className="w-full text-center text-sm font-semibold underline underline-offset-4 disabled:text-ink-soft disabled:no-underline">
            {wait > 0 ? `Kod kelmadimi? ${wait} soniyadan keyin qayta yuborish mumkin` : "Kodni qayta yuborish"}
          </button>
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
