"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BookOpen, FileText, Loader2 } from "lucide-react";
import { downloadPaidPreviewInvoice } from "@/app/actions/paidPreview";
import { useUserPaidPreviews } from "@/hooks/usePaidPreview";
import { useMyBillingDocuments } from "@/hooks/useBillingDocuments";
import { BillingDocumentList, BillingDocumentsError } from "./BillingDocuments";
import { PAID_PREVIEW_CURRENCY } from "@/lib/paidPreview";
import { formatDisplayDate, formatPrice } from "@/lib/utils";
import type { UserPaidPreview } from "@/app/types/paidPreview";
import type { CustomerBillingDocument } from "@/app/types/billing";

const STATUS_TEXT: Record<UserPaidPreview["status"], string> = {
  PAID: "The fee comes off the price when you buy the book",
  APPLIED: "Used on your book",
  LAPSED: "The book was not bought in time",
  REFUNDED: "Fee refunded",
};

function PaidPreviewRow({
  preview,
  documents,
}: {
  preview: UserPaidPreview;
  documents: CustomerBillingDocument[];
}) {
  const [isDownloading, setIsDownloading] = useState(false);
  // A lapsed or refunded preview has no book left to open.
  const canOpen = preview.status === "PAID" || preview.status === "APPLIED";

  const download = async (invoiceNumber: string) => {
    setIsDownloading(true);
    try {
      await downloadPaidPreviewInvoice(preview.id, invoiceNumber);
    } catch {
      toast.error("Couldn't download the invoice. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-5 bg-white rounded-2xl border-2 border-[#914A8C]/20 shadow-sm">
      <div className="min-w-0">
        <h3 className="break-words font-bold text-gray-900 leading-tight">{preview.comicTitle}</h3>
        <p className="text-sm text-gray-500 mt-1">
          {formatPrice(preview.fee, PAID_PREVIEW_CURRENCY)}
          {preview.paidAt && ` · paid ${formatDisplayDate(preview.paidAt)}`}
        </p>
        <p className="text-sm font-medium text-gray-600 mt-1">
          {STATUS_TEXT[preview.status]}
          {preview.status === "PAID" &&
            preview.expiresAt &&
            `, until ${formatDisplayDate(preview.expiresAt)}`}
        </p>
      </div>
      {canOpen && (
        <Link
          href={`/personalize/${preview.orderSessionId}/preview`}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#914A8C] hover:bg-[#7a3e75] text-white font-bold text-sm rounded-xl transition-colors shadow-sm"
        >
          <BookOpen size={16} />
          View your book
        </Link>
      )}
      {/* A fee that lapsed without a new Tax Invoice (before the new bills started) has the older invoice only. */}
      {preview.status === "LAPSED" &&
        preview.invoiceNumber &&
        !documents.some((doc) => doc.docType === "INV") && (
        <button
          type="button"
          onClick={() => download(preview.invoiceNumber!)}
          disabled={isDownloading}
          className="inline-flex items-center gap-2 text-sm font-bold text-[#914A8C] hover:text-[#7a3e75] disabled:opacity-70 cursor-pointer"
        >
          {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
          Download invoice
        </button>
      )}
      {documents.length > 0 && (
        <div className="w-full border-t border-gray-100 pt-3">
          <BillingDocumentList documents={documents} />
        </div>
      )}
    </li>
  );
}

/** The customer's paid previews. Draws nothing when there are none. */
export function PaidPreviewList() {
  const { data: previews } = useUserPaidPreviews();
  const { data: bills, isError: billsFailed, refetch: refetchBills } = useMyBillingDocuments();
  if (!previews?.length) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-gray-900">Paid previews</h2>
      {billsFailed && !bills && <BillingDocumentsError onRetry={() => refetchBills()} />}
      <ul className="space-y-3">
        {previews.map((preview) => (
          <PaidPreviewRow
            key={preview.id}
            preview={preview}
            documents={
              bills?.paidPreviews.find((group) => group.paidPreviewId === preview.id)?.documents ?? []
            }
          />
        ))}
      </ul>
    </section>
  );
}
