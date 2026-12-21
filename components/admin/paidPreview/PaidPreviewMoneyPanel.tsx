"use client";

import { formatMoney } from "@/lib/utils";
import type { PaidPreviewMoney as Money } from "@/app/types/stats";
import { PaidPreviewMoney } from "./PaidPreviewMoney";

/** The overview block: the range, all time under each figure, and the reconciliation line. */
export function PaidPreviewMoneyPanel({ money }: { money: Money }) {
  const rec = money.reconciliation;
  const balanced = rec.difference === "0.00";
  return (
    <div className="px-5 sm:px-6 pb-5 space-y-3">
      <PaidPreviewMoney
        main={money.range}
        lifetime={money.lifetime}
        nextHeldUntil={money.nextHeldUntil}
      />
      <p
        className="text-xs text-neutral-500"
        title="All time, for books that are paid and still stand. Cancelled books and books refunded in full are left out on both sides, so a refund of a cancelled order that is not yet paid out is not in this line. Fees used on books are inside Book sales. Fee refunds that failed are counted as still kept. It is not the Refunded tile above, which covers only refunds on orders of the chosen period."
      >
        All time: book sales {formatMoney(rec.bookSales, "INR")} + fees kept{" "}
        {formatMoney(rec.feesKept, "INR")} = money received {formatMoney(rec.received, "INR")} less
        refunds {formatMoney(rec.refunds, "INR")} = {formatMoney(rec.net, "INR")}
        {!balanced && (
          <span className="text-red-700 font-semibold">
            {" "}
            (does not tie: difference {formatMoney(rec.difference, "INR")})
          </span>
        )}
      </p>
    </div>
  );
}
