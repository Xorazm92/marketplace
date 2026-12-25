// Intl ishlatilmaydi: server va brauzerdagi ICU maʼlumoti farq qilsa, narx har xil
// chiziladi va gidratatsiya buziladi (mehnat-aiʼda shu xato boʻlgan).
export function formatSum(value: number): string {
  const rounded = Math.round(value);
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${rounded < 0 ? "-" : ""}${digits} soʻm`;
}

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

export function formatDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getDate()}-${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Oydagi yoshni oʻqiladigan koʻrinishga: 18 → "18 oy" ("1 yosh" emas — razmer notoʻgʻri tushunilardi), 30 → "2,5 yosh".
function agePart(months: number): [string, string] {
  if (months < 12 || (months < 24 && months % 12 !== 0)) return [String(months), "oy"];
  return [`${Math.floor(months / 12)}${months % 12 === 6 ? ",5" : ""}`, "yosh"];
}

export function ageLabel(min: number | null, max: number | null): string | null {
  if (max == null) return min ? `${agePart(min).join(" ")}dan` : null;
  if (!min) return `${agePart(max).join(" ")}gacha`;
  const [from, fromUnit] = agePart(min);
  const [to, toUnit] = agePart(max);
  if (fromUnit !== toUnit) return `${from} ${fromUnit} – ${to} ${toUnit}`;
  return from === to ? `${from} ${fromUnit}` : `${from}–${to} ${fromUnit}`;
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING: "Qabul qilindi",
  CONFIRMED: "Tasdiqlandi",
  PROCESSING: "Yigʻilmoqda",
  SHIPPED: "Yoʻlda",
  DELIVERED: "Yetkazildi",
  CANCELLED: "Bekor qilindi",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "Toʻlanmagan",
  PAID: "Toʻlangan",
  FAILED: "Xato",
  CANCELLED: "Bekor qilingan",
  REFUNDED: "Qaytarilgan",
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  PAYME: "Payme",
  CLICK: "Click",
  CASH: "Naqd, yetkazganda",
};

// Faqat haqiqatan yoqilgan usullar aytiladi: kalitsiz muhitda "Payme, Click" deb vaʼda berilmaydi.
export function paymentSummary(methods: string[]): string {
  const online = methods.filter((m) => m !== "CASH").map((m) => PAYMENT_METHOD_LABEL[m] ?? m).join(", ");
  const cash = methods.includes("CASH");
  if (online && cash) return `${online} orqali yoki yetkazganda naqd toʻlaysiz`;
  if (online) return `${online} orqali toʻlaysiz`;
  return cash ? "Pulni mahsulotni olganda naqd berasiz" : "";
}

export function shippingSummary({ flat_fee, free_from }: { flat_fee: number; free_from: number }): string {
  if (!flat_fee) return "Yetkazish bepul";
  return `Yetkazish ${formatSum(flat_fee)}${free_from > 0 ? `, ${formatSum(free_from)}dan bepul` : ""}`;
}
