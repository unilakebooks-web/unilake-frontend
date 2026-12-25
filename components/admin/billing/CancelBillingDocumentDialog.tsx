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
import { Textarea } from "@/components/ui/textarea";
import { useCancelBillingDocument } from "@/hooks/useBillingDocuments";
import { BILLING_DOC_LABEL } from "@/lib/billingDocuments";
import { getErrorMessage } from "@/lib/utils";
import type { AdminBillingDocument } from "@/app/types/billing";

// ⚠️ The same limits as the backend's cancelBillingDocumentSchema (validators/billingDocument.schema.ts).
const REASON_MIN = 3;
const REASON_MAX = 300;

/**
 * Marks a document cancelled, with the reason. The server keeps the row and the number for good: a cancelled
 * document is never deleted and its number is never given to another document.
 */
export function CancelBillingDocumentDialog({
  doc,
  open,
  onOpenChange,
}: {
  doc: AdminBillingDocument;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [reason, setReason] = useState("");
  const { mutateAsync, isPending } = useCancelBillingDocument();
  const trimmed = reason.trim();
  const valid = trimmed.length >= REASON_MIN && trimmed.length <= REASON_MAX;

  const confirm = async () => {
    if (!valid) return;
    try {
      await mutateAsync({ id: doc.id, reason: trimmed });
      toast.success(`${doc.serial} is cancelled.`);
      onOpenChange(false);
      setReason("");
    } catch (err) {
      toast.error("Failed to cancel: " + getErrorMessage(err, "Server error"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md bg-white border border-[#914A8C]/20 shadow-xl rounded-2xl p-6">
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-bold text-neutral-900">
            Cancel this {BILLING_DOC_LABEL[doc.docType]}?
          </DialogTitle>
          <DialogDescription className="text-sm text-neutral-600">
            <strong className="break-all">{doc.serial}</strong> stays on record as Cancelled. It is never
            deleted and its number is never used again. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <label htmlFor="cancel-reason" className="text-sm font-semibold text-neutral-900">
            Why is it cancelled?
          </label>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={REASON_MAX}
            rows={3}
            disabled={isPending}
            className="rounded-xl bg-white"
          />
          <p className="text-xs text-neutral-500">
            Kept as written, for your accountant. {trimmed.length}/{REASON_MAX}
          </p>
        </div>
        {/* The safe choice comes first and stands out, on a phone as on a desktop. */}
        <DialogFooter className="flex-col gap-2 pt-3 sm:flex-row">
          <Button
            type="button"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
            className="w-full rounded-xl bg-[#914A8C] hover:bg-[#7a3e75] text-white font-semibold sm:w-auto"
          >
            Keep it
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending || !valid}
            onClick={confirm}
            className="w-full rounded-xl border-red-300 text-red-700 hover:bg-red-50 font-semibold sm:w-auto"
          >
            {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Cancel document
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
