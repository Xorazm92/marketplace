// Telefon muhitdan oʻqiladi: build paytida qotib qolmasin.
export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supportPhone } from "@/lib/site";

export const metadata: Metadata = { title: "Aloqa" };

export default function ContactsPage() {
  if (!supportPhone) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl sm:text-4xl">Aloqa</h1>
      <p>
        Telefon: <a href={`tel:${supportPhone.replace(/[^\d+]/g, "")}`} className="text-xl font-semibold underline underline-offset-4">{supportPhone}</a>
      </p>
      <p>Buyurtma boʻyicha savol boʻlsa, uning raqamini (INB-…) tayyorlab qoʻying. U <Link href="/orders" className="font-semibold underline underline-offset-4">Buyurtmalarim</Link> sahifasida turadi.</p>
    </div>
  );
}
