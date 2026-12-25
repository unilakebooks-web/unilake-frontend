"use client";

import { format } from "date-fns";
import { Receipt } from "lucide-react";
import { useAuth } from "@/app/hooks/useAuth";
import { UserRole } from "@/app/types/auth";
import { useOrderBillingDocuments } from "@/hooks/useBillingDocuments";
import { BILLING_DOC_LABEL, dayFromIst } from "@/lib/billingDocuments";
import { formatMoney } from "@/lib/utils";
import { BillingDocumentActions, BillingStatusBadge } from "./BillingDocumentActions";

/**
 * The bills of one order and of the paid preview it used: Receipt Voucher, Bill of Supply, Tax Invoice and any
 * Refund Voucher or Credit Note. Master admin only (the server closes these routes to a sub-admin), and drawn
 * only when the order has documents, so an order from before the new bills looks as it always did.
 */
export function OrderDocumentsCard({ orderId }: { orderId: string }) {
  const { user } = useAuth();
  const isMaster = user?.role === UserRole.ADMIN;
  const { data } = useOrderBillingDocuments(orderId, isMaster);
  const documents = data?.documents ?? [];
  if (!isMaster || documents.length === 0) return null;

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4 text-[#914A8C]">
        <Receipt className="w-4 h-4" />
        <h2 className="font-bold uppercase text-xs tracking-wider">Bills and receipts</h2>
      </div>
      <ul className="divide-y divide-neutral-100">
        {documents.map((doc) => (
          <li key={doc.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-neutral-900">{BILLING_DOC_LABEL[doc.docType]}</span>
                <BillingStatusBadge doc={doc} />
              </div>
              <p className="font-mono text-xs text-neutral-600 break-all">{doc.serial}</p>
              <p className="text-xs text-neutral-500">
                {format(dayFromIst(doc.issueDateIst), "d MMM yyyy")} · {formatMoney(doc.grandTotal, "INR")}
                {doc.linkedSerial && <span className="break-all"> · refers to {doc.linkedSerial}</span>}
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
