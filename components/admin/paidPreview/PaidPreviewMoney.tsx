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
    help: "Fees paid and not yet used, not income yet, tax status not decided. Also includes fees past their 30 days that the daily check has not invoiced yet, fees under dispute, and fees used on a book that was then refunded in full. Dated by the day the fee was paid.",
    amount: (b) => b.held.amount,
    count: (b) => b.held.count,
  },
  {
    key: "used",
    label: "Used on books",
    help: "Fees used on a paid book that stands in Book sales. Already inside Book sales, shown for information only, not extra money. Dated by the day the fee was paid.",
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
    help: "Fees given back to the customer, accepted by the payment provider. Dated by the day the refund was made. A refunded fee is in no other figure.",
    amount: (b) => b.refunded.amount,
    count: (b) => b.refunded.count,
  },
];

// Shown only when there is something in them.
const EXTRA_CARDS: Card[] = [
  {
    key: "refundPending",
    label: "Fee refunds not completed",
    help: "Refunds of a paid preview fee that were asked for but failed or were not sent yet. The money is still with us. Dated by the day the refund was asked for. Check Needs attention.",
    amount: (b) => b.refundPending?.amount ?? "0.00",
    count: (b) => b.refundPending?.count ?? 0,
  },
  {
    key: "lostDispute",
    label: "Fees lost in a dispute",
    help: "Fees the customer's bank took back after a lost dispute. Not refunded by us. Dated by the day it was marked.",
    amount: (b) => b.lostDispute?.amount ?? "0.00",
    count: (b) => b.lostDispute?.count ?? 0,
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
  const cards = [
    ...CARDS,
    ...EXTRA_CARDS.filter((card) => card.count(main) > 0 || (lifetime && card.count(lifetime) > 0)),
  ];
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {cards.map((card) => (
        <div
          key={card.key}
          title={card.help}
          className="rounded-2xl border border-[#914A8C]/15 bg-white/70 p-3 sm:p-4 min-w-0 [&:last-child:nth-child(odd)]:col-span-2 xl:[&:last-child:nth-child(odd)]:col-span-1"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#914A8C]">
            {card.label}
          </div>
          <div className="text-xl sm:text-2xl font-black tabular-nums text-neutral-900 mt-1 break-words">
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
