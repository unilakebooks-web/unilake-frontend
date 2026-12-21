"use client";

import { useState } from "react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { OrderPagination } from "@/components/admin/order/OrderPagination";
import { RefundPreviewDialog } from "@/components/admin/order/RefundPreviewFeeButton";
import { usePaidPreviews } from "@/hooks/usePaidPreview";
import { PAID_PREVIEW_CURRENCY } from "@/lib/paidPreview";
import { formatAdminDate, formatAdminDateTime, formatPrice, getErrorMessage } from "@/lib/utils";
import { PaidPreviewMoney } from "./PaidPreviewMoney";
import { TaxReportDownload } from "./TaxReportDownload";
import type { AdminPaidPreview } from "@/app/types/paidPreview";

/** The status in plain words, with the date or invoice that explains it. */
function statusText(row: AdminPaidPreview): string {
  switch (row.status) {
    case "PAID":
      return row.expiresAt ? `Held until ${formatAdminDate(row.expiresAt)}` : "Held";
    case "APPLIED":
      return "Used on a book";
    case "LAPSED":
      return row.invoiceNumber
        ? `Taxable: invoice ${row.invoiceNumber}${row.invoiceGst ? ` (GST ${formatPrice(row.invoiceGst, PAID_PREVIEW_CURRENCY)})` : ""}`
        : "Taxable: receipt, no GST";
    default:
      if (row.feeRefund === "LOST_DISPUTE") return "Lost dispute";
      if (row.feeRefund === "FAILED") return "Refund failed, retry";
      if (row.feeRefund === "WAITING") return "Refund asked for, not sent yet";
      return row.refundedAt ? `Refunded on ${formatAdminDate(row.refundedAt)}` : "Refunded";
  }
}

/** Every paid preview, newest first, with the refund of an unused one. */
export function PaidPreviewList() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = usePaidPreviews(page);

  return (
    <section className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 shadow-sm p-6 sm:p-8">
      <h2 className="text-lg font-bold text-neutral-900 mb-4">Paid previews</h2>
      {data?.summary && (
        <div className="mb-5 space-y-3">
          <PaidPreviewMoney main={data.summary} nextHeldUntil={data.summary.nextHeldUntil} />
          <TaxReportDownload />
        </div>
      )}
      {isLoading ? (
        <Skeleton className="h-24 w-full rounded-2xl bg-[#F8E7D2]/80" />
      ) : !data ? (
        <div className="text-sm text-red-700">
          <p className="mb-3">Failed to load the list: {getErrorMessage(error, "Unknown error")}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>
            Try Again
          </Button>
        </div>
      ) : data.entries.length === 0 ? (
        <p className="text-sm text-neutral-500">Nobody has bought a paid preview yet.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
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
                        <div className="text-xs text-neutral-500 break-all">{row.customerEmail}</div>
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
                      {row.orderId && (
                        <Link
                          href={`/admin/orders/${row.orderId}`}
                          className="block font-semibold text-[#914A8C] underline"
                        >
                          View order
                        </Link>
                      )}
                      {row.refundable && (
                        <RefundPreviewDialog
                          previewId={row.id}
                          amount={formatPrice(row.fee, PAID_PREVIEW_CURRENCY)}
                        />
                      )}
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
