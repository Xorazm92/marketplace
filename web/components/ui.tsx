import Link from "next/link";
import type { ComponentProps } from "react";

// Tugmalar — yumaloq "pill": asosiy harakat toʻq (savatga, buyurtma berish), ikkinchi darajali —
// oq, ingichka chegarali. Bosilganda biroz kattalashadi (bozor saytlaridagi kabi).
const base = "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-semibold transition hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100";
export const buttonStyles = {
  primary: `${base} bg-ink text-white hover:bg-black`,
  secondary: `${base} border-2 border-ink bg-white text-ink hover:bg-paper`,
  danger: `${base} border-2 border-block-red bg-white text-block-red hover:bg-red-50`,
  quiet: `${base} px-3 text-ink underline-offset-4 hover:underline`,
};

export function Button({ variant = "primary", className = "", ...props }: ComponentProps<"button"> & { variant?: keyof typeof buttonStyles }) {
  return <button className={`${buttonStyles[variant]} ${className}`} {...props} />;
}

export function ButtonLink({ variant = "primary", className = "", ...props }: ComponentProps<typeof Link> & { variant?: keyof typeof buttonStyles }) {
  return <Link className={`${buttonStyles[variant]} ${className}`} {...props} />;
}

// Yordamchi matn label'dan tashqarida: aks holda u maydonning nomiga qo'shilib ketadi
// (ekran o'quvchisi "Manzil Ko'cha, uy..." deb o'qiydi).
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">{label}</span>
        {children}
      </label>
      {hint && !error && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
      {error && <p className="mt-1 text-sm text-block-red">{error}</p>}
    </div>
  );
}

export const inputStyles = "w-full rounded-lg border border-[#b8b8b8] bg-white px-3 py-2.5 outline-none focus:border-ink focus:ring-2 focus:ring-ink/10";

export function ErrorNote({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="rounded-xl border-2 border-block-red bg-red-50 px-4 py-3 text-sm text-block-red">{children}</p>;
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-paper px-6 py-14 text-center">
      <h2 className="font-display text-3xl">{title}</h2>
      {children && <div className="mx-auto mt-3 max-w-md text-ink-soft">{children}</div>}
    </div>
  );
}

export function Spinner({ label = "Yuklanmoqda" }: { label?: string }) {
  return (
    <p className="py-10 text-center text-ink-soft" aria-live="polite">
      {label}…
    </p>
  );
}
