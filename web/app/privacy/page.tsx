import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Maxfiylik" };

// Matn kodning haqiqiy xatti-harakatini tasvirlaydi. Yangi maʼlumot yigʻilsa yoki yangi xizmatga
// yuborilsa, shu sahifa ham oʻzgarishi kerak.
const SECTIONS: Array<[string, string[]]> = [
  ["Qanday maʼlumot saqlanadi", [
    "Telefon raqamingiz va ismingiz — hisobingizga kirish va buyurtma boʻyicha bogʻlanish uchun.",
    "Yetkazish manzillari va buyurtmalar tarixi.",
    "Savat, sevimlilar va siz yozgan sharhlar.",
  ]],
  ["Boshqalarga nima koʻrinadi", ["Sharhingiz yonida faqat ismingiz chiqadi. Telefon, familiya va manzil ochiq sahifalarda koʻrsatilmaydi."]],
  ["Uchinchi tomonlar", [
    "Telefon raqamingiz kirish kodini yuborish uchun SMS xizmatiga beriladi.",
    "Payme yoki Click orqali toʻlasangiz, ularga buyurtma raqami va summasi yuboriladi. Karta maʼlumotini ularning sahifasida kiritasiz, u bizga kelmaydi va saqlanmaydi.",
  ]],
  ["Brauzeringizda", ["Hisobdan chiqib ketmasligingiz uchun kirish belgisi brauzer xotirasida saqlanadi. «Chiqish» tugmasi uni oʻchiradi. Reklama kuzatuvchilari ishlatilmaydi."]],
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-3xl sm:text-4xl">Maxfiylik</h1>
      {SECTIONS.map(([title, items]) => (
        <section key={title} className="space-y-2">
          <h2 className="text-xl font-bold">{title}</h2>
          <ul className="list-disc space-y-1 pl-5">{items.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      ))}
      <p>Ism va manzillarni <Link href="/profile" className="font-semibold underline underline-offset-4">Profil</Link> sahifasida oʻzgartirasiz.</p>
    </div>
  );
}
