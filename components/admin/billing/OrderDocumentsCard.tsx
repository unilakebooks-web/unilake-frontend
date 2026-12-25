"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RetryButton } from "@/components/shared/RetryButton";
import { useAuth } from "@/app/hooks/useAuth";
import { UserRole } from "@/app/types/auth";
import { useOrderBillingDocuments } from "@/hooks/useBillingDocuments";
import { BILLING_DOC_LABEL, dayFromIst } from "@/lib/billingDocuments";
import { formatMoney, getErrorMessage } from "@/lib/utils";
import { BillingDocumentActions, BillingStatusBadge } from "./BillingDocumentActions";
import { RefundDocumentDialog } from "./RefundDocumentDialog";

/**
 * The bills of one order and of the paid preview it used: Receipt Voucher, Bill of Supply, Tax Invoice and any
 * Refund Voucher or Credit Note. Master admin only (the server closes these routes to a sub-admin), and drawn
 * only when the order has documents, so an order from before the new bills looks as it always did. When the list
 * cannot be read it says so, with a way to try again. `creditNoteDue` is the order's own word that it was cancelled
 * and its Bill of Supply still has no Credit Note.
 */
export function OrderDocumentsCard({ orderId, creditNoteDue = false }: { orderId: string; creditNoteDue?: boolean }) {
  const { user } = useAuth();
  const isMaster = user?.role === UserRole.ADMIN;
  const { data, isError, error, refetch } = useOrderBillingDocuments(orderId, isMaster);
  const [creditNoteOpen, setCreditNoteOpen] = useState(false);
  const documents = data?.documents ?? [];
  if (!isMaster) return null;
  if (isError && !data) {
    return (
      <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4 text-[#914A8C]">
          <Receipt className="w-4 h-4" />
          <h2 className="font-bold uppercase text-xs tracking-wider">Bills and receipts</h2>
        </div>
        <div className="text-sm text-red-700">
          <p className="mb-3 break-words">
            Failed to load the bills and receipts: {getErrorMessage(error, "Unknown error")}
          </p>
          <RetryButton ui size="sm" variant="outline" onRetry={() => refetch()}>
            Try Again
          </RetryButton>
        </div>
      </div>
    );
  }
  if (documents.length === 0) return null;

  // The Credit Note goes against the order's Bill of Supply; once one is issued the notice goes, without waiting for
  // the order to be read again.
  const bill = documents.find((doc) => doc.docType === "BOS" && doc.status === "ISSUED");
  const due =
    creditNoteDue &&
    !!bill &&
    !documents.some((doc) => doc.docType === "CN" && doc.status === "ISSUED" && doc.linkedDocumentId === bill.id);

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4 text-[#914A8C]">
        <Receipt className="w-4 h-4" />
        <h2 className="font-bold uppercase text-xs tracking-wider">Bills and receipts</h2>
      </div>
      {due && (
        <div role="alert" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-bold">Credit Note due</p>
          <p className="mt-1 break-words">
            This order was cancelled, and its Bill of Supply {bill.serial} has no Credit Note yet. Issue one so the
            bill is taken off the GST figures. It moves no money; the refund is made separately.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setCreditNoteOpen(true)}
            className="mt-3 rounded-lg border-amber-300 bg-white"
          >
            Issue Credit Note
          </Button>
          {/* Mounted only while open, so its boxes start empty each time. */}
          {creditNoteOpen && <RefundDocumentDialog original={bill} open onOpenChange={setCreditNoteOpen} />}
        </div>
      )}
      <ul className="divide-y divide-neutral-100">
        {documents.map((doc) => (
          <li key={doc.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-neutral-900">{BILLING_DOC_LABEL[doc.docType]}</span>
                <BillingStatusBadge doc={doc} />
              </div>
              <p className="font-mono text-xs text-neutral-600 whitespace-nowrap">{doc.serial}</p>
              <p className="text-xs text-neutral-500">
                {format(dayFromIst(doc.issueDateIst), "d MMM yyyy")} · {formatMoney(doc.grandTotal, "INR")}
                {doc.linkedSerial && <span> · refers to <span className="whitespace-nowrap">{doc.linkedSerial}</span></span>}
              </p>
              {doc.cancellation && (
                <p className="text-xs text-red-700 break-words">Reason: {doc.cancellation.reason}</p>
              )}
            </div>
            <BillingDocumentActions doc={doc} all={documents} />
          </li>
        ))}
      </ul>
    </div>
  );
}
