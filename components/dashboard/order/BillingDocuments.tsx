"use client";

import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Download, FileText, Loader2 } from "lucide-react";
import { downloadMyBillingDocument } from "@/app/actions/billing";
import { useMyBillingDocuments } from "@/hooks/useBillingDocuments";
import { BILLING_DOC_LABEL, dayFromIst } from "@/lib/billingDocuments";
import { getErrorMessage } from "@/lib/utils";
import type { CustomerBillingDocument } from "@/app/types/billing";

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
        <p className="text-xs text-gray-500 break-all">
          {doc.serial} · {format(dayFromIst(doc.issueDateIst), "d MMM yyyy")}
        </p>
      </div>
      <button
        type="button"
        onClick={download}
        disabled={isDownloading}
        aria-label={`Download ${BILLING_DOC_LABEL[doc.docType]} ${doc.serial}`}
        className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-[#914A8C] hover:text-[#7a3e75] disabled:opacity-70 cursor-pointer"
      >
        {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        Download
      </button>
    </li>
  );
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

/** The bills of one order, under its card or on its page. Draws nothing when it has none. */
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
