"use client";

import { formatMoney } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { PreviewFigure, RecordTotal, RevenueRecordKind } from "@/app/types/revenueRecords";

// The name and the hover text of each figure are the overview's own, so the total on a list is
// recognised as the tile it adds up to.
const FIGURES: Record<string, { label: string; help: string }> = {
  bookSales: {
    label: "Book sales",
    help: "Books sold, less refunds. A book bought with a paid preview credit counts at its full value, including the fee paid earlier. Paid preview fees are not added. Counted by the day the order was placed. Books carry no GST.",
  },
  bookRefunds: {
    label: "Refunded",
    help: "Money given back on book orders placed in the period, cancelled orders included. Counted by the day the order was placed, not the day of the refund.",
  },
  held: {
    label: "Advance held",
    help: "Fees paid and not yet used, not income yet. Dated by the day the fee was paid.",
  },
  used: {
    label: "Used on books",
    help: "Fees used on a paid book that stands in Book sales. Already inside Book sales, not extra money. Dated by the day the fee was paid.",
  },
  taxable: {
    label: "Taxable fees",
    help: "Fees whose 30 days ended without a book purchase, each on its own tax invoice with GST included in the fee. Dated by the day it lapsed.",
  },
  refunded: {
    label: "Refunded fees",
    help: "Fees given back to the customer, accepted by the payment provider. Dated by the day the refund was made.",
  },
  refundPending: {
    label: "Fee refunds not completed",
    help: "Refunds of a paid preview fee that were asked for but failed or were not sent yet. The money is still with us. Dated by the day the refund was asked for.",
  },
  lostDispute: {
    label: "Fees lost in a dispute",
    help: "Fees the customer's bank took back after a lost dispute. Dated by the day it was marked.",
  },
};

/**
 * The total line of a list: the same figure the overview shows for the same dates. On the paid
 * preview lists each figure is a button that narrows the list to it; pressing it again shows all.
 */
export function RecordTotals({
  kind,
  totals,
  bucket,
  onBucket,
}: {
  kind: RevenueRecordKind;
  totals: RecordTotal[];
  bucket: PreviewFigure | null;
  onBucket: (bucket: PreviewFigure | null) => void;
}) {
  const narrowable = kind === "preview-revenue" || kind === "preview-refunds";
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {totals.map((total) => {
        const figure = FIGURES[total.key];
        const active = narrowable && bucket === total.key;
        const body = (
          <>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#914A8C]">
              {figure?.label ?? total.key}
            </div>
            <div className="text-xl sm:text-2xl font-black tabular-nums text-neutral-900 mt-1 break-words">
              {formatMoney(total.amount, total.currency)}
            </div>
            <div className="text-xs font-medium text-neutral-500 mt-1">
              {total.count} {kind.startsWith("book") ? (total.count === 1 ? "order" : "orders") : total.count === 1 ? "fee" : "fees"}
              {kind.startsWith("book") && totals.length > 1 ? ` in ${total.currency}` : ""}
            </div>
            {total.taxableValue !== undefined && total.gst !== undefined && (
              <div className="text-xs font-medium text-neutral-500 mt-0.5">
                taxable {formatMoney(total.taxableValue, total.currency)} + GST {formatMoney(total.gst, total.currency)}
              </div>
            )}
            {total.key === "used" && (
              <div className="text-xs font-medium text-neutral-500 mt-0.5">already in Book sales, not extra</div>
            )}
          </>
        );
        const box = cn(
          "rounded-2xl border bg-white/70 p-3 sm:p-4 min-w-0 text-left",
          active ? "border-[#914A8C] ring-2 ring-[#914A8C]/20" : "border-[#914A8C]/15"
        );
        return narrowable ? (
          <button
            key={total.key}
            type="button"
            title={figure?.help}
            aria-pressed={active}
            onClick={() => onBucket(active ? null : (total.key as PreviewFigure))}
            className={cn(box, "transition-colors hover:bg-white")}
          >
            {body}
          </button>
        ) : (
          <div key={`${total.key}-${total.currency}`} title={figure?.help} className={box}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
