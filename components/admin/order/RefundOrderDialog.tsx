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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRefundOrder } from "@/hooks/useOrders";
import type { AdminOrderDetail } from "@/app/types/order";
import { getErrorMessage, twoDecimals } from "@/lib/utils";

// ⚠️ Same rules as refundOrderBodySchema in the backend validators/order.schema.ts.
const MIN_REASON = 3;
const MAX_REASON = 300;
const MONEY = /^\d{1,8}(\.\d{1,2})?$/;

export function RefundOrderDialog({
  order,
  onClose,
}: {
  order: AdminOrderDetail;
  onClose: () => void;
}) {
  const { mutateAsync, isPending } = useRefundOrder(order.id);
  // What the admin saw when the dialog opened: the server refuses if it has changed since.
  const [seen] = useState(() => ({
    refunded: order.refund!.refundedAmount,
    remaining: order.refund!.remaining,
  }));
  const [partial, setPartial] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const amountValid =
    MONEY.test(amount) && Number(amount) > 0 && Number(amount) <= Number(seen.remaining);
  const changed = order.refund!.refundedAmount !== seen.refunded;
  const blocked = changed || reason.trim().length < MIN_REASON || (partial && !amountValid);

  const confirm = async () => {
    setErrorMessage(null);
    try {
      const { refund } = await mutateAsync({
        ...(partial && { amount }),
        alreadyRefunded: seen.refunded,
        reason: reason.trim(),
      });
      onClose();
      if (refund.status === "FAILED") {
        toast.error(`The refund failed. ${refund.failureReason ?? "Check it in Razorpay."}`);
      } else if (refund.status === "REQUESTED") {
        toast.warning("Razorpay has not confirmed the refund yet, it will be sent again.");
      } else {
        toast.success("The refund is on its way.");
      }
    } catch (err) {
      setErrorMessage(getErrorMessage(err, "Failed to refund the order"));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent
        showCloseButton={!isPending}
        className="max-h-[90vh] overflow-y-auto sm:max-w-md bg-white border border-[#914A8C]/20 shadow-xl rounded-2xl p-6"
      >
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-bold text-neutral-900">Refund this order</DialogTitle>
          <DialogDescription className="text-xs text-neutral-500 font-medium">
            The money goes back through Razorpay and the customer is emailed. This cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 text-sm text-neutral-900">
          <label className="flex items-center gap-2">
            <input type="radio" checked={!partial} disabled={isPending} onChange={() => setPartial(false)} />
            Everything left: {order.currency} {twoDecimals(seen.remaining)}
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={partial} disabled={isPending} onChange={() => setPartial(true)} />
            Part of it
          </label>
          {partial && (
            <div className="space-y-1.5">
              <Label htmlFor="refund-amount" className="text-xs font-semibold text-neutral-700">
                Amount in {order.currency}, at most {twoDecimals(seen.remaining)}
              </Label>
              <Input
                id="refund-amount"
                inputMode="decimal"
                value={amount}
                disabled={isPending}
                onChange={(e) => setAmount(e.target.value.trim())}
                autoComplete="off"
                className="h-10 rounded-xl bg-white"
              />
              {amount && !amountValid && (
                <p className="text-xs text-red-700">Enter an amount such as 499 or 499.50, up to {twoDecimals(seen.remaining)}.</p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="refund-reason" className="text-xs font-semibold text-neutral-700">
            Reason (at least {MIN_REASON} characters)
          </Label>
          <Textarea
            id="refund-reason"
            value={reason}
            disabled={isPending}
            onChange={(e) => setReason(e.target.value)}
            maxLength={MAX_REASON}
            className="rounded-xl bg-white border-neutral-200"
          />
        </div>

        {changed && (
          <p className="text-sm text-amber-800">
            The refunds of this order changed. Close this and press Refund again.
          </p>
        )}

        {errorMessage && (
          <div role="alert" className="p-2 bg-red-50 text-red-800 text-xs font-semibold rounded-lg text-center break-words">
            {errorMessage}
          </div>
        )}

        <DialogFooter className="gap-2 pt-3 border-t border-neutral-100 mt-4">
          <Button type="button" variant="outline" disabled={isPending} onClick={onClose} className="rounded-xl">
            Close
          </Button>
          <Button
            type="button"
            disabled={isPending || blocked}
            onClick={confirm}
            className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Refunding…
              </>
            ) : (
              "Refund"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
