"use client";

import { formatAdminDate, formatMoney } from "@/lib/utils";
import type { PreviewMoneyBuckets } from "@/app/types/stats";

const INR = "INR";

type Card = {
  key: string;
  label: string;
  help: string;
  amount: (b: PreviewMoneyBuckets) => string;
  count: (b: PreviewMoneyBuckets) => number;
  note?: (b: PreviewMoneyBuckets) => string | undefined;
};

const CARDS: Card[] = [
  {
    key: "held",
    label: "Advance held",
    help: "Fees paid and not yet used, still inside their 30 days. Not income yet and the tax status is not decided. Dated by the day the fee was paid.",
    amount: (b) => b.held.amount,
    count: (b) => b.held.count,
  },
  {
    key: "used",
    label: "Used on books",
    help: "Fees used on a paid book. Already inside Book sales, shown for information only, not extra money. Dated by the day the fee was paid.",
    amount: (b) => b.used.amount,
    count: (b) => b.used.count,
    note: () => "already in Book sales, not extra",
  },
  {
    key: "taxable",
    label: "Taxable fees",
    help: "Fees whose 30 days ended without a book purchase. Each is income for the preview service on its own tax invoice with GST included in the fee. Dated by the day it lapsed.",
    amount: (b) => b.taxable.amount,
    count: (b) => b.taxable.count,
    note: (b) =>
      b.taxable.taxableValue !== undefined && b.taxable.gst !== undefined
        ? `taxable ${formatMoney(b.taxable.taxableValue, INR)} + GST ${formatMoney(b.taxable.gst, INR)}`
        : undefined,
  },
  {
    key: "refunded",
    label: "Refunded fees",
    help: "Fees given back to the customer. Dated by the day of the refund. A refunded fee is in no other figure.",
    amount: (b) => b.refunded.amount,
    count: (b) => b.refunded.count,
  },
];

/**
 * The four figures of the paid preview money. `main` is the figure shown big; `lifetime`, when
 * given, is shown under it as the all time line.
 */
export function PaidPreviewMoney({
  main,
  lifetime,
  nextHeldUntil,
}: {
  main: PreviewMoneyBuckets;
  lifetime?: PreviewMoneyBuckets;
  nextHeldUntil?: string | null;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      {CARDS.map((card) => (
        <div
          key={card.key}
          title={card.help}
          className="rounded-2xl border border-[#914A8C]/15 bg-white/70 p-4"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#914A8C]">
            {card.label}
          </div>
          <div className="text-2xl font-black tabular-nums text-neutral-900 mt-1">
            {formatMoney(card.amount(main), INR)}
          </div>
          <div className="text-xs font-medium text-neutral-500 mt-1">
            {card.count(main)} {card.count(main) === 1 ? "fee" : "fees"}
            {lifetime &&
              ` · ${formatMoney(card.amount(lifetime), INR)} (${card.count(lifetime)}) all time`}
          </div>
          {card.note?.(main) && (
            <div className="text-xs font-medium text-neutral-500 mt-0.5">{card.note(main)}</div>
          )}
          {card.key === "held" && nextHeldUntil && card.count(lifetime ?? main) > 0 && (
            <div className="text-xs font-medium text-neutral-500 mt-0.5">
              next turns on {formatAdminDate(nextHeldUntil)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
