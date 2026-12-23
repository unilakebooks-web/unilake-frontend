"use client";

import { AlertTriangle, Eye, Hourglass, IndianRupee, Receipt, ShoppingBag, Undo2 } from "lucide-react";
import type { StatsSummary } from "@/app/types/stats";
import { formatMoney, formatMoneyCompact } from "@/lib/utils";
import { StatTile } from "./StatTile";

/**
 * Picks which currency a tile leads with.
 *
 * `revenue` is an array because totals are never summed across currencies. Only
 * INR is active today so this almost always has one entry, but when a second
 * market is switched on the busiest currency leads and the rest move to the
 * supporting line - which is honest, where an added-together number would not be.
 */
function primaryBucket<T extends { orderCount: number }>(
  buckets: T[]
): T | undefined {
  if (buckets.length === 0) return undefined;
  return [...buckets].sort((a, b) => b.orderCount - a.orderCount)[0];
}

function secondaryCurrencies(
  buckets: { currency: string; total: string }[],
  primaryCurrency: string | undefined
): string {
  return buckets
    .filter((bucket) => bucket.currency !== primaryCurrency)
    .map((bucket) => formatMoneyCompact(bucket.total, bucket.currency))
    .join(" · ");
}

const RANGE_LABEL: Record<string, string> = {
  "7d": "last 7 days",
  "30d": "last 30 days",
  all: "all time",
};

export function KpiRow({
  summary,
  isLoading,
}: {
  summary: StatsSummary | undefined;
  isLoading: boolean;
}) {
  const revenue = primaryBucket(summary?.revenue ?? []);
  const lifetime = primaryBucket(summary?.lifetime ?? []);

  const otherCurrencies = secondaryCurrencies(
    summary?.revenue ?? [],
    revenue?.currency
  );

  const attention = summary?.needsAttention;

  // Stuck orders, each once and none of the two counts below (older backends
  // do not send it).
  const stuckCount = attention?.stuckOrders ?? 0;

  // Refunds reported by Razorpay alone are for information, so not counted here.
  const refundCounts = attention?.refunds;
  const refundActions = refundCounts
    ? refundCounts.cancelUnfinished +
      (refundCounts.courierBookingLive ?? 0) +
      refundCounts.refundMissing +
      refundCounts.refundWaiting +
      refundCounts.disputeOpen
    : 0;

  const refunded = primaryBucket(summary?.refunded ?? []);
  // Refunded preview fees of the range. Older backends do not send them.
  const previewRefunded = summary?.paidPreviews?.money?.range.refunded;
  const unfinished = summary?.refundsNotCompleted ?? [];
  const unfinishedCount = unfinished.reduce((sum, bucket) => sum + bucket.count, 0);

  // Only the counts that genuinely need an admin to act. Awaiting-selection
  // is the customer's move and abandoned checkouts are nobody's fault, so
  // neither belongs in a number meant to read as a to-do list.
  const actionableCount = attention
    ? attention.shiprocketFailed + attention.awaitingDimensions + stuckCount + refundActions
    : 0;

  const covers = summary?.coverTypeSplit;
  const coverTotal = covers ? covers.HARDCOVER + covers.SOFTCOVER : 0;
  const hardcoverShare =
    coverTotal > 0 && covers
      ? Math.round((covers.HARDCOVER / coverTotal) * 100)
      : null;

  // A custom window has no preset name; the page heading carries its dates.
  const rangeLabel = summary
    ? summary.range === "custom"
      ? "chosen dates"
      : (RANGE_LABEL[summary.range] ?? "")
    : "";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <StatTile
        isLoading={isLoading}
        icon={IndianRupee}
        label="Book sales"
        value={revenue ? formatMoneyCompact(revenue.total, revenue.currency) : "N/A"}
        sub={
          otherCurrencies
            ? `plus ${otherCurrencies}`
            : lifetime
              ? `${formatMoneyCompact(lifetime.total, lifetime.currency)} all time`
              : undefined
        }
        help="Books sold, less refunds. A book bought with a paid preview credit counts at its full value, including the fee paid earlier. Paid preview fees are not added, they are shown under Paid preview money. Books carry no GST."
      />

      <StatTile
        isLoading={isLoading}
        icon={ShoppingBag}
        label="Paid orders"
        help="Paid book orders. Paid preview fees are not orders."
        value={revenue ? String(revenue.orderCount) : "0"}
        sub={
          lifetime ? `${lifetime.orderCount} all time` : `in the ${rangeLabel}`
        }
      />

      <StatTile
        isLoading={isLoading}
        icon={Receipt}
        label="Avg order value"
        help="Book sales divided by paid orders, a book with a credit at its full value. Paid preview fees are left out."
        value={
          revenue && revenue.orderCount > 0
            ? formatMoney(revenue.averageOrderValue, revenue.currency)
            : "N/A"
        }
        sub={
          hardcoverShare !== null
            ? `${hardcoverShare}% hardcover`
            : "No paid orders yet"
        }
      />

      <StatTile
        isLoading={isLoading}
        icon={AlertTriangle}
        label="Needs attention"
        value={String(actionableCount)}
        tone={actionableCount > 0 ? "alert" : "default"}
        sub={
          actionableCount > 0
            ? "Orders waiting on you"
            : "Nothing waiting on you"
        }
        // Only the attention list shows stuck orders; a mix is broken down in
        // the panel below.
        href={
          actionableCount === 0
            ? undefined
            : actionableCount === stuckCount + refundActions
              ? "/admin/orders?view=attention"
              : "#needs-attention"
        }
      />

      {/* Only once a preview has been sold in the range. */}
      {summary?.paidPreviews && summary.paidPreviews.sold > 0 && (
        <StatTile
          icon={Eye}
          label="Paid previews sold"
          href="/admin/paid-preview"
          value={String(summary.paidPreviews.sold)}
          sub={`${summary.paidPreviews.usedOnBooks} used · ${summary.paidPreviews.lapsed} lapsed · ${summary.paidPreviews.refunded} refunded`}
          help="Previews paid for in the period, counted by the day the fee was paid, each with the status it has now. The Taxable fees figure in Paid preview money counts by the day the fee lapsed, so the two do not have to match."
        />
      )}

      {/* Older backends send neither figure. */}
      {summary?.refunded && (
        <StatTile
          icon={Undo2}
          label="Refunded"
          value={refunded ? formatMoneyCompact(refunded.total, refunded.currency) : "None"}
          sub={
            summary.refunded.length > 1
              ? `plus ${secondaryCurrencies(summary.refunded, refunded?.currency)}`
              : `on orders of ${rangeLabel === "all time" ? "" : "the "}${rangeLabel}`
          }
          note={
            previewRefunded && previewRefunded.count > 0
              ? `Paid preview fees refunded: ${formatMoneyCompact(previewRefunded.amount, "INR")} (${previewRefunded.count})`
              : undefined
          }
          help="Money given back on book orders created in the period, cancelled orders included. Paid preview fees refunded in the period are on the second line. The less refunds figure in the reconciliation under Paid preview money is all time and covers a different set."
        />
      )}

      {summary?.refundsNotCompleted && (
        <StatTile
          icon={Hourglass}
          label="Refunds not completed"
          value={String(unfinishedCount)}
          sub={
            unfinishedCount > 0
              ? unfinished.map((bucket) => formatMoneyCompact(bucket.total, bucket.currency)).join(" · ")
              : "All refunds are paid out"
          }
        />
      )}
    </div>
  );
}
