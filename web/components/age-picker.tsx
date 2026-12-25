import Link from "next/link";

// Oyda: backend `age_months` ga mos mahsulotlarni qaytaradi. Har guruh oraligʻining oʻrtasi.
export const AGE_GROUPS = [
  { label: "0–1", name: "Chaqaloq", months: 6, tone: "bg-[#fdebd2]" },
  { label: "1–3", name: "Kichkintoy", months: 24, tone: "bg-[#dcefe6]" },
  { label: "3–5", name: "Bogʻcha yoshi", months: 48, tone: "bg-[#e3e8f8]" },
  { label: "5–8", name: "Kichik maktab yoshi", months: 78, tone: "bg-[#f8e1e7]" },
  { label: "8+", name: "Maktab yoshi", months: 108, tone: "bg-[#f3ecd9]" },
];

// Dumaloq tanlov (bozor saytlaridagi "qiziqish boʻyicha" doiralari kabi).
export function AgePicker() {
  return (
    <ul className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 py-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:px-0">
      {AGE_GROUPS.map((group) => (
        <li key={group.label} className="shrink-0">
          <Link href={`/catalog?age_months=${group.months}`} className="group flex w-24 flex-col items-center gap-2.5 text-center sm:w-auto">
            <span className={`grid h-24 w-24 place-content-center rounded-full transition duration-300 group-hover:scale-105 sm:h-32 sm:w-32 lg:h-40 lg:w-40 ${group.tone}`}>
              <span className="font-display text-3xl leading-none sm:text-4xl lg:text-5xl">{group.label}</span>
              <span className="mt-1 text-sm">yosh</span>
            </span>
            <span className="text-sm font-semibold leading-snug group-hover:underline">{group.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
