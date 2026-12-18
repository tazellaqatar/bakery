import { ORDER_STATUS_META, type OrderStatus } from "@bakery/shared";

const TONE_CLASSES: Record<string, string> = {
  amber: "bg-amber-100 text-amber-800 border-amber-200",
  blue: "bg-sky-100 text-sky-800 border-sky-200",
  violet: "bg-violet-100 text-violet-800 border-violet-200",
  green: "bg-emerald-100 text-emerald-800 border-emerald-200",
  neutral: "bg-stone-100 text-stone-600 border-stone-200",
  red: "bg-rose-100 text-rose-800 border-rose-200",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASSES[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}
