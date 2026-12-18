import { ShoppingCart } from "lucide-react";

export function OrderListPageHeader({ total, subtitle }: { total?: number; subtitle?: string }) {
  return (
    <div className="flex items-center gap-4">
      <div className="w-12 h-12 rounded-2xl bg-[#914A8C]/10 flex items-center justify-center shrink-0">
        <ShoppingCart className="w-6 h-6 text-[#914A8C]" />
      </div>
      <div>
        <h1 className="text-2xl font-black text-[#914A8C] uppercase tracking-wide">Orders</h1>
        <p className="text-sm font-semibold text-neutral-500">
          {subtitle ?? (total === undefined
            ? "Loading orders…"
            : `${total} ${total === 1 ? "order" : "orders"} total`)}
        </p>
      </div>
    </div>
  );
}
