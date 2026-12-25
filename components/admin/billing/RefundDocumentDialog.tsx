"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useIssueRefundDocument } from "@/hooks/useBillingDocuments";
import { BILLING_DOC_LABEL } from "@/lib/billingDocuments";
import { formatMoney, getErrorMessage } from "@/lib/utils";
import type { AdminBillingDocument } from "@/app/types/billing";

// ⚠️ The same limits as the backend's refundDocumentSchema (validators/billingDocument.schema.ts).
const REASON_MIN = 3;
const REASON_MAX = 150;
const REF_MAX = 64;
const REF_PATTERN = /^[A-Za-z0-9_./-]+$/;
const AMOUNT_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;

/** The refund document that goes against each kind of original. */
export const REFUND_DOCUMENT_FOR = {
  BOS: { kind: "credit-note", label: "Credit Note", button: "Issue Credit Note" },
  RV: { kind: "refund-voucher", label: "Refund Voucher", button: "Issue Refund Voucher" },
} as const;

/**
 * Issues a Credit Note (after a book was billed) or a Refund Voucher (before any book) against one document, by
 * hand: full or part of the amount, with the reason. It moves no money; the refund is made separately at Razorpay or
 * by bank. Master admin only.
 */
export function RefundDocumentDialog({
  original,
  open,
  onOpenChange,
}: {
  original: AdminBillingDocument;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const target = original.docType === "BOS" ? REFUND_DOCUMENT_FOR.BOS : REFUND_DOCUMENT_FOR.RV;
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [refundRef, setRefundRef] = useState("");
  const [moneyRefunded, setMoneyRefunded] = useState(false);
  const { mutateAsync, isPending } = useIssueRefundDocument();

  // The button for a Receipt Voucher is only offered while no bill or tax invoice has used the advance, so the
  // Refund Voucher ends a paid preview that is still open: the whole advance, and the money is refunded by hand first.
  const wholeAdvance = original.docType === "RV";
  const total = Number(original.grandTotal);
  const typedAmount = wholeAdvance ? "" : amount.trim();
  const reasonText = reason.trim();
  const refText = refundRef.trim();
  const amountProblem =
    typedAmount === ""
      ? null
      : !AMOUNT_PATTERN.test(typedAmount)
        ? "Enter an amount such as 499 or 499.50"
        : Number(typedAmount) <= 0
          ? "The refund must be more than zero"
          : Number(typedAmount) > total
            ? `Not more than the ${BILLING_DOC_LABEL[original.docType]} (${formatMoney(original.grandTotal, "INR")})`
            : null;
  const refProblem =
    refText === "" ? null : refText.length > REF_MAX || !REF_PATTERN.test(refText) ? "Use only letters, numbers and _ . / -" : null;
  const valid =
    !amountProblem &&
    !refProblem &&
    reasonText.length >= REASON_MIN &&
    reasonText.length <= REASON_MAX &&
    (!wholeAdvance || moneyRefunded);

  const confirm = async () => {
    if (!valid) return;
    try {
      const issued = await mutateAsync({
        kind: target.kind,
        originalId: original.id,
        body: {
          ...(typedAmount && { amount: typedAmount }),
          reason: reasonText,
          ...(refText && { refundRef: refText }),
        },
      });
      toast.success(`${target.label} ${issued.serial} issued.`);
      onOpenChange(false);
    } catch (err) {
      toast.error(`Failed to issue the ${target.label}: ` + getErrorMessage(err, "Server error"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto bg-white border border-[#914A8C]/20 shadow-xl rounded-2xl p-6">
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-bold text-neutral-900">Issue a {target.label}?</DialogTitle>
          <DialogDescription className="text-sm text-neutral-600">
            Against {BILLING_DOC_LABEL[original.docType]} <strong className="break-all">{original.serial}</strong> (
            {formatMoney(original.grandTotal, "INR")}).{" "}
            {wholeAdvance
              ? `Only the whole advance can be refunded. Only one ${target.label} can be issued for a document.`
              : `This only writes the document. It does not send any money: refund the customer at Razorpay or by bank first or after, as you do today. Only one ${target.label} can be issued for a document, so a part refund is also the last.`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="refund-amount" className="text-sm font-semibold text-neutral-900">
              Amount (rupees)
            </label>
            <Input
              id="refund-amount"
              value={wholeAdvance ? original.grandTotal : amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder={original.grandTotal}
              readOnly={wholeAdvance}
              disabled={isPending}
              aria-invalid={!!amountProblem}
              className="h-10 rounded-xl bg-white"
            />
            <p className={amountProblem ? "text-xs font-semibold text-red-600" : "text-xs text-neutral-500"}>
              {amountProblem ??
                (wholeAdvance ? "The whole advance is refunded." : "Leave empty for the whole amount.")}
            </p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="refund-reason" className="text-sm font-semibold text-neutral-900">
              Reason (printed on the document)
            </label>
            <Textarea
              id="refund-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={REASON_MAX}
              rows={2}
              disabled={isPending}
              className="rounded-xl bg-white"
            />
            <p className="text-xs text-neutral-500">
              {reasonText.length}/{REASON_MAX}
            </p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="refund-ref" className="text-sm font-semibold text-neutral-900">
              Refund reference (optional)
            </label>
            <Input
              id="refund-ref"
              value={refundRef}
              onChange={(e) => setRefundRef(e.target.value)}
              maxLength={REF_MAX}
              disabled={isPending}
              aria-invalid={!!refProblem}
              className="h-10 rounded-xl bg-white font-mono text-sm"
            />
            <p className={refProblem ? "text-xs font-semibold text-red-600" : "text-xs text-neutral-500"}>
              {refProblem ?? "The Razorpay refund id or bank reference, printed as the refund reference."}
            </p>
          </div>
        </div>
        {wholeAdvance && (
          <div role="alert" className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <p className="font-semibold">
              This ends the customer&apos;s paid preview and cannot be undone. Refund the money at Razorpay yourself
              first; this document does not send any money.
            </p>
            <label className="flex items-start gap-2 text-neutral-900">
              <input
                type="checkbox"
                checked={moneyRefunded}
                disabled={isPending}
                onChange={(e) => setMoneyRefunded(e.target.checked)}
                className="mt-1"
              />
              I have refunded the money
            </label>
          </div>
        )}
        {/* The safe choice comes first and stands out, on a phone as on a desktop. */}
        <DialogFooter className="flex-col gap-2 pt-3 sm:flex-row">
          <Button
            type="button"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
            className="w-full rounded-xl bg-[#914A8C] hover:bg-[#7a3e75] text-white font-semibold sm:w-auto"
          >
            Do not issue
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending || !valid}
            onClick={confirm}
            className="w-full rounded-xl border-red-300 text-red-700 hover:bg-red-50 font-semibold sm:w-auto"
          >
            {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {target.button}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
