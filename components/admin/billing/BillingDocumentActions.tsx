"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadAdminBillingDocument } from "@/app/actions/billing";
import { getErrorMessage } from "@/lib/utils";
import { CancelBillingDocumentDialog } from "./CancelBillingDocumentDialog";
import { REFUND_DOCUMENT_FOR, RefundDocumentDialog } from "./RefundDocumentDialog";
import type { AdminBillingDocument } from "@/app/types/billing";

/**
 * Download, cancel and, for a Bill of Supply or a Receipt Voucher, the manual Credit Note or Refund Voucher of one
 * document. Master admin only: the screens that show this are closed to sub-admins. `all` is the other documents
 * shown with this one; when it already holds the refund document of this one (or, for a Receipt Voucher, the bill or
 * invoice that used the advance), the button is not offered. The server decides in the end and says so when the list
 * shown here is only a part.
 */
export function BillingDocumentActions({
  doc,
  all = [],
}: {
  doc: AdminBillingDocument;
  all?: AdminBillingDocument[];
}) {
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);

  const refundTarget =
    doc.docType === "BOS" ? REFUND_DOCUMENT_FOR.BOS : doc.docType === "RV" ? REFUND_DOCUMENT_FOR.RV : null;
  const alreadyRefunded = all.some(
    (other) =>
      other.status === "ISSUED" &&
      // One refund document each.
      ((other.linkedDocumentId === doc.id && (other.docType === "CN" || other.docType === "RFV")) ||
        // An advance that a bill or a tax invoice used is refunded on that bill (a Credit Note), not as an advance.
        (doc.docType === "RV" &&
          (other.docType === "BOS" || other.docType === "INV") &&
          (other.linkedDocumentId === doc.id ||
            (doc.paidPreviewId !== null && other.paidPreviewId === doc.paidPreviewId))))
  );

  const download = async () => {
    setBusy(true);
    try {
      await downloadAdminBillingDocument(doc.id, doc.fileName);
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not download the document"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="outline" onClick={download} disabled={busy} className="rounded-lg">
        {busy ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Download className="w-3.5 h-3.5 mr-1.5" />}
        Download
      </Button>
      {doc.status === "ISSUED" && refundTarget && !alreadyRefunded && (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setRefundOpen(true)}
            className="rounded-lg"
          >
            {refundTarget.button}
          </Button>
          {/* Mounted only while open, so its boxes start empty each time. */}
          {refundOpen && <RefundDocumentDialog original={doc} open onOpenChange={setRefundOpen} />}
        </>
      )}
      {doc.status === "ISSUED" && (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setCancelOpen(true)}
            className="rounded-lg border-red-300 text-red-700 hover:bg-red-50"
          >
            Cancel
          </Button>
          {/* Mounted only while open, so its reason box starts empty each time. */}
          {cancelOpen && <CancelBillingDocumentDialog doc={doc} open onOpenChange={setCancelOpen} />}
        </>
      )}
    </div>
  );
}

export function BillingStatusBadge({ doc }: { doc: AdminBillingDocument }) {
  return doc.status === "CANCELLED" ? (
    <span
      title={doc.cancellation ? `Cancelled: ${doc.cancellation.reason}` : "Cancelled"}
      className="inline-block rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-bold text-red-700"
    >
      Cancelled
    </span>
  ) : (
    <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
      Issued
    </span>
  );
}
