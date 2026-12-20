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
import { useRecordManualRefund } from "@/hooks/useOrders";
import type { AdminOrderDetail, ManualRefundInput } from "@/app/types/order";
import { getErrorMessage } from "@/lib/utils";

// ⚠️ Same rules as manualRefundBodySchema in the backend validators/order.schema.ts.
const MIN_REASON = 3;
const MAX_REASON = 300;
const MAX_REFERENCE = 100;
const MONEY = /^\d{1,8}(\.\d{1,2})?$/;
const METHODS: { value: ManualRefundInput["method"]; label: string }[] = [
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "UPI", label: "UPI" },
  { value: "CASH", label: "Cash" },
];

export function ManualRefundDialog({
  order,
  onClose,
}: {
  order: AdminOrderDetail;
  onClose: () => void;
}) {
  const { mutateAsync, isPending } = useRecordManualRefund(order.id);
  // What the admin saw when the dialog opened: the server refuses if it has changed since.
  const [seen] = useState(() => ({
    refunded: order.refund!.refundedAmount,
    remaining: order.refund!.remaining,
  }));
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<ManualRefundInput["method"]>("BANK_TRANSFER");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const amountValid =
    MONEY.test(amount) && Number(amount) > 0 && Number(amount) <= Number(seen.remaining);
  const changed = order.refund!.refundedAmount !== seen.refunded;
  const blocked = changed || !amountValid || reason.trim().length < MIN_REASON;

  const confirm = async () => {
    setErrorMessage(null);
    try {
      await mutateAsync({
        amount,
        alreadyRefunded: seen.refunded,
        method,
        ...(reference.trim() && { reference: reference.trim() }),
        reason: reason.trim(),
      });
      onClose();
      toast.success("The refund is recorded.");
    } catch (err) {
      setErrorMessage(getErrorMessage(err, "Failed to record the refund"));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent
        showCloseButton={!isPending}
        className="max-h-[90vh] overflow-y-auto sm:max-w-md bg-white border border-[#914A8C]/20 shadow-xl rounded-2xl p-6"
      >
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-bold text-neutral-900">
            Record a refund paid elsewhere
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-500 font-medium">
            Use this only after you have paid the customer yourself. No money is sent and no refund
            email goes out, so tell the customer yourself. Do not record a refund made in the Razorpay
            dashboard here, it is picked up by itself. It does not cancel the order. This cannot be
            undone.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="manual-amount" className="text-xs font-semibold text-neutral-700">
            Amount paid in {order.currency}, at most {seen.remaining}
          </Label>
          <Input
            id="manual-amount"
            inputMode="decimal"
            value={amount}
            disabled={isPending}
            onChange={(e) => setAmount(e.target.value.trim())}
            autoComplete="off"
            className="h-10 rounded-xl bg-white"
          />
          {amount && !amountValid && (
            <p className="text-xs text-red-700">Enter an amount such as 499 or 499.50, up to {seen.remaining}.</p>
          )}
        </div>

        <fieldset className="flex flex-wrap items-center gap-4 text-sm text-neutral-900">
          <legend className="text-xs font-semibold text-neutral-700 mb-1.5">Paid by</legend>
          {METHODS.map((option) => (
            <label key={option.value} className="flex items-center gap-2">
              <input
                type="radio"
                checked={method === option.value}
                disabled={isPending}
                onChange={() => setMethod(option.value)}
              />
              {option.label}
            </label>
          ))}
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="manual-reference" className="text-xs font-semibold text-neutral-700">
            Transaction reference (optional)
          </Label>
          <Input
            id="manual-reference"
            value={reference}
            disabled={isPending}
            onChange={(e) => setReference(e.target.value)}
            maxLength={MAX_REFERENCE}
            autoComplete="off"
            className="h-10 rounded-xl bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="manual-reason" className="text-xs font-semibold text-neutral-700">
            Reason (at least {MIN_REASON} characters)
          </Label>
          <Textarea
            id="manual-reason"
            value={reason}
            disabled={isPending}
            onChange={(e) => setReason(e.target.value)}
            maxLength={MAX_REASON}
            className="rounded-xl bg-white border-neutral-200"
          />
        </div>

        {changed && (
          <p className="text-sm text-amber-800">
            The refunds of this order changed. Close this and open it again.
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
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving…
              </>
            ) : (
              "Record refund"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
