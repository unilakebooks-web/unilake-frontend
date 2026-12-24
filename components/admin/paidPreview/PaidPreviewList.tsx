"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { OrderPagination } from "@/components/admin/order/OrderPagination";
import { RefundPreviewDialog } from "@/components/admin/order/RefundPreviewFeeButton";
import { usePaidPreviews } from "@/hooks/usePaidPreview";
import { PAID_PREVIEW_CURRENCY } from "@/lib/paidPreview";
import { formatAdminDate, formatAdminDateTime, formatPrice, getErrorMessage } from "@/lib/utils";
import { PaidPreviewMoney } from "./PaidPreviewMoney";
import { TaxReportDownload } from "./TaxReportDownload";
import { RetryRefundButton } from "./RetryRefundButton";
import type { AdminPaidPreview } from "@/app/types/paidPreview";
import { RetryButton } from "@/components/shared/RetryButton";

/** The status in plain words, with the date or invoice that explains it. */
function statusText(row: AdminPaidPreview): string {
  switch (row.status) {
    case "PAID":
      return row.expiresAt ? `Held until ${formatAdminDate(row.expiresAt)}` : "Held";
    case "APPLIED":
      return "Used on a book";
    case "LAPSED":
      // A receipt has no tax, so it never says "Taxable".
      return Number(row.invoiceGst) > 0
        ? `Taxable: invoice ${row.invoiceNumber} (GST ${formatPrice(row.invoiceGst!, PAID_PREVIEW_CURRENCY)})`
        : row.invoiceNumber
          ? `Receipt ${row.invoiceNumber} (no GST)`
          : "Receipt (no GST)";
    default: {
      const asked = row.feeRefundAt ?? row.refundedAt;
      const on = asked ? ` on ${formatAdminDate(asked)}` : "";
      if (row.feeRefund === "LOST_DISPUTE") return "Lost dispute";
      if (row.feeRefund === "FAILED") return `Refund failed${on}, retry it`;
      if (row.feeRefund === "WAITING") return `Refund asked for${on}, not sent yet`;
      if (row.feeRefund === "PENDING") {
        return asked ? `Refund pending since ${formatAdminDate(asked)}` : "Refund pending";
      }
      return row.refundedAt ? `Refunded on ${formatAdminDate(row.refundedAt)}` : "Refunded";
    }
  }
}

/** What staff can do with a row. */
function RowActions({ row }: { row: AdminPaidPreview }) {
  return (
    <>
      {row.orderId && (
        <Link href={`/admin/orders/${row.orderId}`} className="block font-semibold text-[#914A8C] underline">
          View order
        </Link>
      )}
      {row.refundable && (
        <RefundPreviewDialog
          previewId={row.id}
          amount={formatPrice(row.fee, PAID_PREVIEW_CURRENCY)}
          customer={row.customerName || row.customerEmail || undefined}
          book={row.childName ? `${row.comicTitle} (for ${row.childName})` : row.comicTitle}
        />
      )}
      {row.feeRefund === "FAILED" && <RetryRefundButton previewId={row.id} />}
    </>
  );
}

/** Every paid preview, newest first, with the refund of an unused one. */
export function PaidPreviewList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const { data, isLoading, error, refetch } = usePaidPreviews(page, { status, search });

  // The search goes to the server a moment after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [typed]);

  return (
    <section className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 shadow-sm p-6 sm:p-8">
      <h2 className="text-lg font-bold text-neutral-900 mb-4">Paid previews</h2>
      {data?.summary && (
        <div className="mb-5 space-y-3">
          <PaidPreviewMoney main={data.summary} nextHeldUntil={data.summary.nextHeldUntil} />
          <TaxReportDownload />
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Search by customer name or email"
          aria-label="Search purchases"
          className="h-10 w-full sm:w-72 rounded-xl bg-white border-neutral-200"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
          className="h-10 rounded-xl border border-neutral-200 bg-white px-3 text-sm"
        >
          <option value="">All statuses</option>
          <option value="PAID">Held</option>
          <option value="APPLIED">Used on a book</option>
          <option value="LAPSED">Taxable (lapsed)</option>
          <option value="REFUNDED">Refunded</option>
        </select>
      </div>
      {isLoading ? (
        <Skeleton className="h-24 w-full rounded-2xl bg-[#F8E7D2]/80" />
      ) : !data ? (
        <div className="text-sm text-red-700">
          <p className="mb-3">Failed to load the list: {getErrorMessage(error, "Unknown error")}</p>
          <RetryButton ui size="sm" variant="outline" onRetry={() => refetch()}>
            Try Again
          </RetryButton>
        </div>
      ) : data.entries.length === 0 ? (
        <p className="text-sm text-neutral-500">
          {status || search ? "No purchase matches this search." : "Nobody has bought a paid preview yet."}
        </p>
      ) : (
        <>
          {/* Narrow screens: one card per purchase, with its buttons in reach. */}
          <ul className="space-y-3 xl:hidden">
            {data.entries.map((row) => (
              <li key={row.id} className="rounded-2xl border border-neutral-200 bg-white p-4 text-sm space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-neutral-900 break-words">
                      {row.customerName || "Removed account"}
                    </div>
                    {row.customerEmail && (
                      <div className="text-xs text-neutral-500 [overflow-wrap:anywhere]">{row.customerEmail}</div>
                    )}
                  </div>
                  <div className="shrink-0 font-semibold text-neutral-900">
                    {formatPrice(row.fee, PAID_PREVIEW_CURRENCY)}
                  </div>
                </div>
                <div className="text-neutral-700">
                  {row.comicTitle}
                  {row.childName && <span className="text-neutral-500"> for {row.childName}</span>}
                </div>
                <div className="font-medium text-neutral-900">{statusText(row)}</div>
                <div className="text-xs text-neutral-500">
                  Paid {formatAdminDateTime(row.paidAt)}
                  {row.expiresAt && <> · valid until {formatAdminDateTime(row.expiresAt)}</>}
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <RowActions row={row} />
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden xl:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-[#914A8C] border-b border-[#914A8C]/15">
                  {["Customer", "Book", "Fee", "Status", "Paid (IST)", "Valid until", ""].map((h) => (
                    <th key={h} className="px-2 py-2 font-bold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.entries.map((row) => (
                  <tr key={row.id} className="border-b border-neutral-100 last:border-0 align-top">
                    <td className="px-2 py-3">
                      <div className="font-semibold text-neutral-900 break-words">
                        {row.customerName || "Removed account"}
                      </div>
                      {row.customerEmail && (
                        <div className="text-xs text-neutral-500 break-words [overflow-wrap:anywhere]">
                          {row.customerEmail}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-3 text-neutral-700">
                      {row.comicTitle}
                      {row.childName && (
                        <div className="text-xs text-neutral-500">for {row.childName}</div>
                      )}
                    </td>
                    <td className="px-2 py-3 whitespace-nowrap">
                      {formatPrice(row.fee, PAID_PREVIEW_CURRENCY)}
                    </td>
                    <td className="px-2 py-3">{statusText(row)}</td>
                    <td className="px-2 py-3 text-neutral-700">{formatAdminDateTime(row.paidAt)}</td>
                    <td className="px-2 py-3 text-neutral-700">
                      {formatAdminDateTime(row.expiresAt)}
                    </td>
                    <td className="px-2 py-3 space-y-2 text-right whitespace-nowrap">
                      <RowActions row={row} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <OrderPagination pagination={data.pagination} onPageChange={setPage} itemLabel="previews" />
        </>
      )}
    </section>
  );
}
