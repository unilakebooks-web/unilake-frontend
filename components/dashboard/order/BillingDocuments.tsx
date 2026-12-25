"use client";

import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Download, FileText, Loader2 } from "lucide-react";
import { downloadMyBillingDocument } from "@/app/actions/billing";
import { useMyBillingDocuments } from "@/hooks/useBillingDocuments";
import { useUserPaidPreviews } from "@/hooks/usePaidPreview";
import { BILLING_DOC_LABEL, dayFromIst, orderCanHaveBills } from "@/lib/billingDocuments";
import { getErrorMessage } from "@/lib/utils";
import { RetryButton } from "@/components/shared/RetryButton";
import type { CustomerBillingDocument } from "@/app/types/billing";
import type { UserOrderRow } from "@/app/types/order";

function DocumentRow({ doc }: { doc: CustomerBillingDocument }) {
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async () => {
    setIsDownloading(true);
    try {
      await downloadMyBillingDocument(doc.id, doc.fileName);
    } catch (error) {
      toast.error(getErrorMessage(error, "Couldn't download the document. Please try again."));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <li className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-bold text-gray-900">{BILLING_DOC_LABEL[doc.docType]}</p>
        <p className="text-xs text-gray-500">
          <span className="whitespace-nowrap">{doc.serial}</span> ·{" "}
          <span className="whitespace-nowrap">{format(dayFromIst(doc.issueDateIst), "d MMM yyyy")}</span>
        </p>
      </div>
      <button
        type="button"
        onClick={download}
        disabled={isDownloading}
        aria-label={`Download ${BILLING_DOC_LABEL[doc.docType]} ${doc.serial}`}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-bold text-[#914A8C] hover:text-[#7a3e75] disabled:opacity-70 cursor-pointer sm:min-h-0"
      >
        {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        Download
      </button>
    </li>
  );
}

/** Said in place of the bills when they could not be read, with a way to try again. */
export function BillingDocumentsError({ onRetry }: { onRetry: () => unknown }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-red-700">
      <p>Your bills could not be loaded.</p>
      <RetryButton
        onRetry={onRetry}
        className="inline-flex min-h-11 items-center font-bold text-[#914A8C] hover:text-[#7a3e75] underline cursor-pointer sm:min-h-0"
      >
        Try again
      </RetryButton>
    </div>
  );
}

/**
 * The one message at the top of My Orders when the bills could not be read. Only for a customer who has an order
 * that was paid or a paid preview: for unpaid and cancelled orders alone there are no bills to miss.
 */
export function MyBillingDocumentsError({ orders }: { orders: UserOrderRow[] }) {
  const { data, isError, refetch } = useMyBillingDocuments();
  const { data: previews } = useUserPaidPreviews();
  if (!isError || data) return null;
  if (!orders.some(orderCanHaveBills) && !previews?.length) return null;
  return <BillingDocumentsError onRetry={() => refetch()} />;
}

/** A list of documents with a download button each. Draws nothing for an empty list. */
export function BillingDocumentList({ documents }: { documents: CustomerBillingDocument[] }) {
  if (documents.length === 0) return null;
  return (
    <ul className="space-y-3">
      {documents.map((doc) => (
        <DocumentRow key={doc.id} doc={doc} />
      ))}
    </ul>
  );
}

/** The bills of one order, under its card. Draws nothing when it has none or they could not be read (the page says so once). */
export function OrderBillingDocuments({ orderId }: { orderId: string }) {
  const { data } = useMyBillingDocuments();
  const documents = data?.orders.find((group) => group.orderId === orderId)?.documents ?? [];
  if (documents.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gray-500">
        <FileText size={14} />
        Your bills
      </h4>
      <BillingDocumentList documents={documents} />
    </div>
  );
}
