import Link from "next/link";

// Oyda: backend `age_months` ga mos mahsulotlarni qaytaradi. Har guruh oraligʻining oʻrtasi.
export const AGE_GROUPS = [
  { label: "0–1", months: 6, tone: "bg-[#fdebd2]" },
  { label: "1–3", months: 24, tone: "bg-[#dcefe6]" },
  { label: "3–5", months: 48, tone: "bg-[#e3e8f8]" },
  { label: "5–8", months: 78, tone: "bg-[#f8e1e7]" },
  { label: "8+", months: 108, tone: "bg-[#f3ecd9]" },
];

// Dumaloq tanlov (bozor saytlaridagi "qiziqish boʻyicha" doiralari kabi).
export function AgePicker({ active, compact = false }: { active?: number; compact?: boolean }) {
  return (
    <div className={`no-scrollbar flex gap-4 overflow-x-auto pb-1 ${compact ? "" : "sm:gap-8"}`}>
      {AGE_GROUPS.map((group) => {
        const selected = active === group.months;
        return (
          <Link
            key={group.label}
            href={selected ? "/catalog" : `/catalog?age_months=${group.months}`}
            aria-pressed={selected}
            className="group flex shrink-0 flex-col items-center gap-2"
          >
            <span
              className={`grid place-items-center rounded-full font-display transition group-hover:scale-105 ${compact ? "h-16 w-16 text-xl" : "h-24 w-24 text-3xl sm:h-32 sm:w-32 sm:text-4xl"} ${selected ? "bg-ink text-white" : `${group.tone} text-ink`}`}
            >
              {group.label}
            </span>
            <span className={`text-sm ${selected ? "font-semibold" : ""} group-hover:underline`}>{group.label} yosh</span>
          </Link>
        );
      })}
    </div>
  );
}
