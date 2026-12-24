"use client";

import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderPagination } from "@/components/admin/order/OrderPagination";
import { useRevenueRecords } from "@/hooks/useRevenueRecords";
import { getErrorMessage } from "@/lib/utils";
import type { PreviewFigure, RevenueRecordKind } from "@/app/types/revenueRecords";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";
import { RecordTotals } from "./RecordTotals";
import { BookRefundsTable, BookRevenueTable, PreviewTable } from "./RecordTables";
import { RetryButton } from "@/components/shared/RetryButton";

const EMPTY_TEXT: Record<RevenueRecordKind, string> = {
  "book-revenue": "No paid book orders in this period.",
  "book-refunds": "No book refunds in this period.",
  "preview-revenue": "No paid preview fees in this period.",
  "preview-refunds": "No paid preview refunds in this period.",
};

const NOTE: Record<RevenueRecordKind, string> = {
  "book-revenue":
    "Paid books that still stand, counted by the day the order was placed, the same as Book sales on the Overview. Books carry no GST. A fee paid earlier for a paid preview is added back to the book it was used on.",
  "book-refunds":
    "Orders placed in the period with money given back, cancelled ones included, the same as Refunded on the Overview. Who refunded and why come from the refund record of each order.",
  "preview-revenue":
    "Paid preview fees, each counted in the same figure and on the same day as on the Overview. Used on books is already inside Book sales. Press a figure to list only that one.",
  "preview-refunds":
    "Paid preview fees given back or taken back, counted on the day of the refund. A fee refund keeps no reason of its own: who is read from the admin record, and the reason only where something else shows it.",
};

/** One tab: the total line, then the records, one page at a time. */
export function RevenueRecordsPanel({
  kind,
  range,
  custom,
}: {
  kind: RevenueRecordKind;
  range: StatsRange;
  custom?: CustomRange;
}) {
  const [page, setPage] = useState(1);
  const [bucket, setBucket] = useState<PreviewFigure | null>(null);
  const { data, isLoading, error, refetch, isPlaceholderData } = useRevenueRecords(
    kind,
    range,
    custom,
    bucket,
    page
  );

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full rounded-2xl bg-[#F8E7D2]/70" />
        <Skeleton className="h-64 w-full rounded-3xl bg-[#F8E7D2]/70" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="flex flex-col items-center text-center py-8">
        <p className="font-bold text-red-800 mb-1">Couldn&apos;t load this</p>
        <p className="text-sm text-red-600 mb-4 max-w-sm">{getErrorMessage(error, "Network error")}</p>
        <RetryButton ui onRetry={() => refetch()} className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold">
          Try Again
        </RetryButton>
      </div>
    );
  }

  return (
    <div className={isPlaceholderData ? "space-y-4 opacity-70 transition-opacity" : "space-y-4"}>
      {data.totals.length > 0 ? (
        <RecordTotals
          kind={kind}
          totals={data.totals}
          bucket={bucket}
          onBucket={(next) => {
            setBucket(next);
            setPage(1);
          }}
        />
      ) : (
        <p className="text-sm font-semibold text-neutral-700">Total: none in this period</p>
      )}
      <p className="text-xs text-neutral-500">{NOTE[kind]}</p>

      {data.rows.length === 0 ? (
        <p className="text-sm text-neutral-500 py-8 text-center bg-white/70 rounded-3xl border border-[#914A8C]/15">
          {EMPTY_TEXT[kind]}
        </p>
      ) : (
        <>
          {data.kind === "book-revenue" && <BookRevenueTable rows={data.rows} />}
          {data.kind === "book-refunds" && <BookRefundsTable rows={data.rows} />}
          {(data.kind === "preview-revenue" || data.kind === "preview-refunds") && (
            <PreviewTable rows={data.rows} refunds={data.kind === "preview-refunds"} />
          )}
          <OrderPagination pagination={data.pagination} onPageChange={setPage} itemLabel="records" />
        </>
      )}
    </div>
  );
}
