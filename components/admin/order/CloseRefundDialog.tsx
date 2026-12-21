"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCloseFailedRefund } from "@/hooks/useOrders";
import type { Refund } from "@/app/types/order";
import { getErrorMessage, twoDecimals } from "@/lib/utils";

// ⚠️ Same limits as closeRefundBodySchema in the backend validators/order.schema.ts.
const MIN_REASON = 3;
const MAX_REASON = 300;

export function CloseRefundDialog({
  orderId,
  refund,
  onClose,
}: {
  orderId: string;
  refund: Pick<Refund, "id" | "amount" | "currency">;
  onClose: () => void;
}) {
  const { mutateAsync, isPending } = useCloseFailedRefund(orderId);
  const [reason, setReason] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const confirm = async () => {
    setErrorMessage(null);
    try {
      await mutateAsync({ refundId: refund.id, reason: reason.trim() });
      onClose();
      toast.success("The failed refund is closed.");
    } catch (err) {
      setErrorMessage(getErrorMessage(err, "Failed to close the refund"));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent
        showCloseButton={!isPending}
        className="max-h-[90vh] overflow-y-auto sm:max-w-md bg-white border border-[#914A8C]/20 shadow-xl rounded-2xl p-6"
      >
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-bold text-neutral-900">No further action?</DialogTitle>
          <DialogDescription className="text-xs text-neutral-500 font-medium">
            This sends no money. It takes the failed refund of {refund.currency} {twoDecimals(refund.amount)} off
            the attention list, for example when it was settled another way.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="close-refund-reason" className="text-xs font-semibold text-neutral-700">
            Why is nothing more needed? (at least {MIN_REASON} characters)
          </Label>
          <Textarea
            id="close-refund-reason"
            value={reason}
            disabled={isPending}
            onChange={(e) => setReason(e.target.value)}
            maxLength={MAX_REASON}
            className="rounded-xl bg-white border-neutral-200"
          />
        </div>

        {errorMessage && (
          <div role="alert" className="p-2 bg-red-50 text-red-800 text-xs font-semibold rounded-lg text-center break-words">
            {errorMessage}
          </div>
        )}

        <DialogFooter className="gap-2 pt-3 border-t border-neutral-100 mt-4">
          <Button type="button" variant="outline" disabled={isPending} onClick={onClose} className="rounded-xl">
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isPending || reason.trim().length < MIN_REASON}
            onClick={confirm}
            className="rounded-xl bg-[#914A8C] hover:bg-[#7a3e75] text-white font-semibold"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving…
              </>
            ) : (
              "Close refund"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
