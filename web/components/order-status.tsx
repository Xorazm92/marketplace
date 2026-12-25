import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/format";
import { Icon } from "./icons";

const TONE: Record<string, string> = {
  PENDING: "bg-yellow-100 text-ink",
  CONFIRMED: "bg-blue-100 text-ink",
  PROCESSING: "bg-blue-100 text-ink",
  SHIPPED: "bg-blue-100 text-ink",
  DELIVERED: "bg-green-100 text-ink",
  CANCELLED: "bg-slate-200 text-ink-soft",
  PAID: "bg-green-100 text-ink",
  REFUNDED: "bg-slate-200 text-ink-soft",
};

export function StatusBadge({ status, kind = "order" }: { status: string; kind?: "order" | "payment" }) {
  const label = (kind === "order" ? ORDER_STATUS_LABEL : PAYMENT_STATUS_LABEL)[status] ?? status;
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${TONE[status] ?? "bg-slate-100"}`}>{label}</span>;
}

// Buyurtma bosqichlari haqiqatan ketma-ket — shuning uchun bosqich chizigʻi.
const STEPS = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

export function OrderProgress({ status }: { status: string }) {
  if (status === "CANCELLED") return null;
  const current = STEPS.indexOf(status);
  return (
    <ol className="grid grid-cols-5 text-center text-[11px] font-semibold leading-tight sm:text-sm">
      {STEPS.map((step, i) => {
        const done = i <= current;
        return (
          <li key={step} aria-current={i === current ? "step" : undefined} className="relative px-0.5">
            {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-3.5 h-0.5 w-full ${done ? "bg-ink" : "bg-line"}`} />}
            <span aria-hidden="true" className={`relative z-10 mx-auto mb-2 grid h-7 w-7 place-items-center rounded-full border-2 ${done ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
              {done && <Icon name="check" className="h-4 w-4" />}
            </span>
            <span className={done ? "text-ink" : "text-ink-soft"}>{ORDER_STATUS_LABEL[step]}</span>
          </li>
        );
      })}
    </ol>
  );
}
